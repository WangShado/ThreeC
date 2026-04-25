import csv
import json
import os

csv_path = r'D:\学科竞赛\三创赛\Taiyuan_Business_Matrix_Final.csv'
out_dir = r'D:\学科竞赛\三创赛\dashboard'

malls = {}     
all_shops = {} 

floor_map = {
    'B2': -2, 'B1': -1, '-1': -1, '-2': -2,
    'F1': 1, '1F': 1, '1': 1, '1层': 1, '一层': 1, 'L1': 1, 'L1层': 1, 'F1层': 1,
    'F2': 2, '2F': 2, '2': 2, '2层': 2, '二层': 2, 'L2': 2, 'L2层': 2, 'F2层': 2,
    'F3': 3, '3F': 3, '3': 3, '3层': 3, '三层': 3, 'L3': 3, 'L3层': 3, 'F3层': 3,
    'F4': 4, '4F': 4, '4': 4, '4层': 4, '四层': 4, 'L4': 4, 'L4层': 4, 'F4层': 4,
    'F5': 5, '5F': 5, '5': 5, '5层': 5, '五层': 5, 'L5': 5, 'L5层': 5, 'F5层': 5,
    'F6': 6, '6F': 6, '6': 6, '6层': 6, '六层': 6, 'L6': 6, 'L6层': 6, 'F6层': 6,
    'F7': 7, '7F': 7, '7': 7, '7层': 7, '七层': 7, 
    'F8': 8, '8F': 8, '8': 8, '8层': 8,
    'F17': 17, 'F22': 22, 'F26': 26, 'FF': 1, '1-3': 2, '未知': 1
}

# 用于计算全局大盘真正的 ROI
# 我们依据：全量商铺吸引力均值、全量阻力均值、第一象限优质店的客单价/密度等形成逐级转化率
stats = {
    'total_shops': 0,
    'sum_attraction': 0.0,
    'sum_resistance': 0.0,
    'q1_shops': 0,
    'q2_shops': 0,
    'q1_sum_attraction': 0.0,
    'q1_sum_price': 0.0
}

with open(csv_path, 'r', encoding='utf-8-sig', errors='ignore') as f:
    reader = csv.DictReader(f)
    for row in reader:
        mall = row.get('所属地点', '未知')
        lat_str = row.get('纬度', '0')
        lng_str = row.get('经度', '0')
        res_str = row.get('Resistance_Score', '0')
        att_str = row.get('Attraction_Index', '0')
        price_str = row.get('人均消费', '0')
        
        orig_floor_str = row.get('楼层', '未知')
        floor_str = row.get('补全后标准楼层', orig_floor_str)
        if floor_str == '未知' or floor_str == '':
            floor_str = orig_floor_str

        quadrant_str = row.get('商业象限', '')
        quadrant = 0
        if '第一象限' in quadrant_str: quadrant = 1
        elif '第二象限' in quadrant_str: quadrant = 2
        elif '第三象限' in quadrant_str: quadrant = 3
        elif '第四象限' in quadrant_str: quadrant = 4
        else: quadrant = 3

        try:
            lat = float(lat_str)
            lng = float(lng_str)
            res = float(res_str)
            att = float(att_str)
            price = float(price_str)
        except:
            continue
            
        # 1. Processing resistance for heatmap
        if mall not in malls:
            malls[mall] = {'lat_sum': 0, 'lng_sum': 0, 'res_sum': 0, 'res_max': 0, 'count': 0}
        malls[mall]['lat_sum'] += lat
        malls[mall]['lng_sum'] += lng
        malls[mall]['res_sum'] += res
        malls[mall]['res_max'] = max(malls[mall]['res_max'], res)
        malls[mall]['count'] += 1

        # 2. Detail shops data
        f_num = floor_map.get(floor_str, 0)
        if f_num == 0 and '层' in floor_str and len(floor_str) > 0:
            if floor_str[0].isdigit():
                f_num = int(floor_str[0])
            elif floor_str.endswith('层'):
                 f_num = floor_map.get(floor_str.replace('层', ''), 1)
        
        cat = row.get('大类', '其它')
        sub_cat = row.get('小类', '')

        if mall not in all_shops:
            all_shops[mall] = []
        all_shops[mall].append({
            'name': row.get('POI名称', ''),
            'lat': lat, 'lng': lng,
            'floor': f_num, 'floor_str': floor_str,
            'cat': cat, 'sub_cat': sub_cat,
            'quadrant': quadrant, 'prs': res, 'attr': att, 'price': price
        })

        # 3. Global Stats for ROI Funnel
        stats['total_shops'] += 1
        stats['sum_attraction'] += att
        stats['sum_resistance'] += res
        if quadrant == 1:
            stats['q1_shops'] += 1
            stats['q1_sum_attraction'] += att
            stats['q1_sum_price'] += price
        if quadrant == 2:
            stats['q2_shops'] += 1


mall_heat_data = []
for m, d in malls.items():
    if d['count'] > 0:
        mall_heat_data.append({
            'name': m,
            'lat': d['lat_sum'] / d['count'],
            'lng': d['lng_sum'] / d['count'],
            'res_avg': d['res_sum'] / d['count'],
            'res_max': d['res_max'],
            'count': d['count']
        })

filtered_shops = {m: sh for m, sh in all_shops.items() if len(sh) > 5}

# ======= BUILD REAL ROI FUNNEL =======
# 大盘全局平均衰减
avg_resistance = stats['sum_resistance'] / stats['total_shops'] if stats['total_shops']>0 else 0
avg_attraction = stats['sum_attraction'] / stats['total_shops'] if stats['total_shops']>0 else 0

# 漏斗级 1: 全大盘潜客基数定为 100% (全域客流基础值)
v1 = 100.0

# 漏斗级 2: 受制于客流阻力的人群。取值=真实平均 Resistance_Score * 100 (或依归一化范围算。比如平均 0.65，即 65% 人会迷航)
# 设大盘计算出来的阻力分就是引发寻航需求的触发率，直接反映真实数。
v2 = round(avg_resistance * 100, 1)

# 漏斗级 3: 引流至第二象限“地标”帮助定位的人流率
# 依据第二象限商铺占比，反映商场天生指引流量的覆盖程度
q2_ratio = (stats['q2_shops'] / stats['total_shops']) * 100 if stats['total_shops']>0 else 0
# 在剩余痛点人群中，能被导航工具接管定位的人数，这部分人流被自然地标吸引
v3 = round(min(v2, v2 - q2_ratio + max(q2_ratio, 15)), 1) # 简化运算体现存留

# 漏斗级 4: 向核心 VIP 第一象限有效分发的比率
# 第一象限总吸引力在全盘总吸引力的核心分量 (反映导购能把多少人强行引导至金牌商户)
q1_attr_ratio = (stats['q1_sum_attraction'] / stats['sum_attraction']) * 100 if stats['sum_attraction']>0 else 0
v4 = round(v3 * (q1_attr_ratio / 100), 1)

# 漏斗级 5: 最终转化完成带来直接经济收益的商业回报（成效转化率或消费达成率）
# 依据：这群抵达第一象限的人群中，由于具有高消费属性 (大平均均价)，设定一个固定成交转化系数(例如 25%) 来评估最终购买。
# 第一象限均价越高，对平台的 ROI 抽佣越充沛，这里算真实转换人流比。
v5 = round(v4 * 0.25, 1)  

real_funnel = [
    {'value': v1, 'name': '全域潜在客流(100%覆盖)'},
    {'value': v2, 'name': f'迷航困境客流 (真实平均PRS:{avg_resistance:.2f})'},
    {'value': v3, 'name': f'被系统化引导客流(地标覆盖存留)'},
    {'value': v4, 'name': f'抵达VIP象限客流 (Q1吸引力占比:{q1_attr_ratio:.1f}%)'},
    {'value': v5, 'name': '完成实质高额消费转化 (达成ROI)'}
]

# Q1均价
q1_avg_price = stats['q1_sum_price'] / stats['q1_shops'] if stats['q1_shops']>0 else 0

final_data = {
    'malls': mall_heat_data, 
    'shops': filtered_shops, 
    'roi_funnel': real_funnel,
    'basis': {
        'avg_res': avg_resistance,
        'q1_attr_ratio': q1_attr_ratio,
        'q1_avg_price': q1_avg_price
    }
}

with open(os.path.join(out_dir, 'map_data.json'), 'w', encoding='utf-8') as f:
    json.dump(final_data, f, ensure_ascii=False)

print('Real ROI data processed based on matrix attributes.')
