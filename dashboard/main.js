let globalDataMap = null;
let chart3DInstance = null;

document.addEventListener("DOMContentLoaded", () => {
    fetch("map_data.json")
        .then((res) => res.json())
        .then((data) => {
            globalDataMap = data.shops;
            initDropdown(data.shops);
            initHeatmap(data.malls);
            initFunnel(data.roi_funnel, data.basis);

            const malls = Object.keys(data.shops || {});
            const activeMall = malls.find((mall) => mall.includes("万象城")) || malls[0];
            if (activeMall) {
                document.getElementById("mall-select").value = activeMall;
                update3DChart(activeMall);
            }
        })
        .catch((err) => console.error("Error loading map data:", err));

    fetch("dashboard_extra.json")
        .then((res) => res.json())
        .then((data) => {
            initWordCloud(data.wordcloud, data.sentiments);
            initUserProfile(data.profile);
        })
        .catch((err) => console.error("Error loading extra data:", err));
});

function initDropdown(shopsData) {
    const select = document.getElementById("mall-select");
    select.innerHTML = "";
    Object.keys(shopsData || {}).forEach((mall) => {
        const opt = document.createElement("option");
        opt.value = mall;
        opt.textContent = `${mall} (${shopsData[mall].length}店)`;
        select.appendChild(opt);
    });
    select.addEventListener("change", (event) => update3DChart(event.target.value));
}

const colorPalette = {
    餐饮服务: "#ff7b9f",
    购物服务: "#6fdfff",
    生活服务: "#25d3b6",
    医疗保健服务: "#ffbd73",
    公司企业: "#9b8cff",
    其它: "#9eb0c4",
};

function update3DChart(mallName) {
    const chartDom = document.getElementById("chart-3d");
    if (!chart3DInstance) {
        chart3DInstance = echarts.init(chartDom);
        window.addEventListener("resize", () => chart3DInstance.resize());
    }

    const shops = globalDataMap?.[mallName] || [];
    if (!shops.length) return;

    const lats = shops.map((item) => item.lat);
    const lngs = shops.map((item) => item.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    const seriesData = shops.map((item) => {
        let baseColor = colorPalette[item.cat] || colorPalette["其它"];
        let size = 8;
        let opacity = 0.5;
        let borderColor = "transparent";
        let borderWidth = 0;
        let showLabel = false;

        if (item.quadrant === 1) {
            size = 24;
            opacity = 1;
            borderColor = "#ffe4b3";
            borderWidth = 2;
            showLabel = true;
        } else if (item.quadrant === 2) {
            size = 15;
            opacity = 0.88;
        } else if (item.quadrant === 4) {
            size = 12;
            opacity = 0.65;
            baseColor = "#ffbd73";
        }

        const x = maxLng - minLng > 0 ? ((item.lng - minLng) / (maxLng - minLng)) * 100 : 50;
        const y = maxLat - minLat > 0 ? ((item.lat - minLat) / (maxLat - minLat)) * 100 : 50;

        return {
            value: [x, y, item.floor, item.name, item.cat, item.floor_str, item.quadrant, item.sub_cat],
            itemStyle: {
                color: baseColor,
                opacity,
                borderColor,
                borderWidth,
                shadowBlur: item.quadrant === 1 ? 16 : 6,
                shadowColor: baseColor,
            },
            symbolSize: size,
            label: {
                show: showLabel,
                formatter: "★{@[3]}",
                color: "#eef4ff",
                fontSize: 11,
                backgroundColor: "rgba(12, 24, 38, 0.78)",
                padding: [4, 6],
                borderRadius: 6,
            },
        };
    });

    const option = {
        backgroundColor: "transparent",
        tooltip: {
            formatter: (params) => {
                const value = params.value;
                const quadrantMap = {
                    1: "第一象限｜核心变现区",
                    2: "第二象限｜自然流量区",
                    3: "第三象限｜基础服务区",
                    4: "第四象限｜促销唤醒区",
                };
                return `
                    <div style="padding:6px 8px;font-size:12px;line-height:1.7;">
                        <div style="font-weight:700;color:#ffd166;margin-bottom:4px;">${value[3]}</div>
                        <div>类别：${value[4]} / ${value[7] || "未细分"}</div>
                        <div>楼层：${value[5]}</div>
                        <div>策略分区：${quadrantMap[value[6]] || "普通点位"}</div>
                    </div>
                `;
            },
            backgroundColor: "rgba(7, 17, 27, 0.94)",
            borderColor: "rgba(255,255,255,0.12)",
            textStyle: { color: "#eef4ff" },
        },
        xAxis3D: {
            type: "value",
            axisLine: { lineStyle: { color: "rgba(255,255,255,0.16)" } },
            axisLabel: { show: false },
            splitLine: { show: false },
        },
        yAxis3D: {
            type: "value",
            axisLine: { lineStyle: { color: "rgba(255,255,255,0.16)" } },
            axisLabel: { show: false },
            splitLine: { show: false },
        },
        zAxis3D: {
            type: "value",
            name: "楼层",
            nameTextStyle: { color: "#b6c7d9" },
            axisLine: { lineStyle: { color: "rgba(255,255,255,0.18)" } },
            axisLabel: { color: "#b6c7d9" },
            splitLine: { lineStyle: { color: "rgba(255,255,255,0.05)" } },
        },
        grid3D: {
            boxWidth: 140,
            boxDepth: 100,
            environment: "transparent",
            axisPointer: { lineStyle: { color: "#ffd166" } },
            viewControl: {
                autoRotate: true,
                autoRotateSpeed: 3,
                projection: "perspective",
                alpha: 18,
                beta: 46,
                distance: 210,
            },
            light: {
                main: { shadow: true, intensity: 1.3, color: "#ffffff" },
                ambient: { intensity: 0.55, color: "#6fdfff" },
            },
        },
        series: [
            {
                type: "scatter3D",
                data: seriesData,
                symbol: "roundRect",
                emphasis: {
                    itemStyle: {
                        opacity: 1,
                        borderColor: "#ffffff",
                        borderWidth: 2,
                    },
                },
            },
        ],
    };

    chart3DInstance.setOption(option, true);
}

function gcj02towgs84(lng, lat) {
    const PI = 3.1415926535897932384626;
    const a = 6378245.0;
    const ee = 0.00669342162296594323;

    function transformLat(x, y) {
        let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
        ret += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
        ret += (20.0 * Math.sin(y * PI) + 40.0 * Math.sin(y / 3.0 * PI)) * 2.0 / 3.0;
        ret += (160.0 * Math.sin(y / 12.0 * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0 / 3.0;
        return ret;
    }

    function transformLng(x, y) {
        let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
        ret += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
        ret += (20.0 * Math.sin(x * PI) + 40.0 * Math.sin(x / 3.0 * PI)) * 2.0 / 3.0;
        ret += (150.0 * Math.sin(x / 12.0 * PI) + 300.0 * Math.sin(x / 30.0 * PI)) * 2.0 / 3.0;
        return ret;
    }

    let dlat = transformLat(lng - 105.0, lat - 35.0);
    let dlng = transformLng(lng - 105.0, lat - 35.0);
    const radlat = (lat / 180.0) * PI;
    let magic = Math.sin(radlat);
    magic = 1 - ee * magic * magic;
    const sqrtmagic = Math.sqrt(magic);
    dlat = (dlat * 180.0) / (((a * (1 - ee)) / (magic * sqrtmagic)) * PI);
    dlng = (dlng * 180.0) / ((a / sqrtmagic) * Math.cos(radlat) * PI);
    return [lng - dlng, lat - dlat];
}

function initHeatmap(mallsData) {
    const map = L.map("map-heatmap", {
        zoomControl: false,
        attributionControl: false,
    }).setView([37.81, 112.54], 12);

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        maxZoom: 18,
    }).addTo(map);

    (mallsData || []).forEach((mall) => {
        const isCore =
            mall.name.includes("万象城") ||
            mall.name.includes("茂业") ||
            mall.name.includes("南站") ||
            mall.res_avg > 0.2;

        const radius = isCore
            ? 180 + Math.min(mall.res_avg * 1800, 2200)
            : 120 + mall.res_avg * 480;
        const color = isCore ? "#ff6f91" : "#ffb55e";
        const wgs = gcj02towgs84(mall.lng, mall.lat);

        L.circle([wgs[1], wgs[0]], {
            color,
            fillColor: color,
            fillOpacity: isCore ? 0.58 : 0.28,
            weight: 0,
            radius,
            className: isCore ? "pulse-circle" : "",
        })
            .addTo(map)
            .bindPopup(`
                <div style="padding:6px 8px;background:#07111b;color:#eef4ff;border:1px solid rgba(255,255,255,0.08);border-radius:8px;font-size:12px;line-height:1.7;">
                    <strong style="color:${color};">${mall.name}</strong><br>
                    平均空间阻力：${(mall.res_avg || 0).toFixed(3)}<br>
                    样本商户数：${mall.count || 0}
                </div>
            `);
    });
}

function initWordCloud(words, sentiments) {
    const chart = echarts.init(document.getElementById("wordcloud-panel"));
    window.addEventListener("resize", () => chart.resize());

    const negative = sentiments.find((item) => item.name === "负面抱怨")?.value || 0;
    const neutral = sentiments.find((item) => item.name === "中性吐槽")?.value || 0;
    const solve = sentiments.find((item) => item.name === "寻找解决")?.value || 0;

    chart.setOption({
        backgroundColor: "transparent",
        tooltip: {
            backgroundColor: "rgba(7,17,27,0.94)",
            borderColor: "rgba(255,255,255,0.1)",
            textStyle: { color: "#eef4ff" },
        },
        graphic: [
            {
                type: "text",
                left: "center",
                bottom: "5%",
                style: {
                    text: "高频词越大，代表迷航吐槽越集中",
                    fill: "#9cb1c8",
                    font: "12px Microsoft YaHei",
                },
            },
        ],
        series: [
            {
                type: "wordCloud",
                shape: "circle",
                width: "100%",
                height: "82%",
                gridSize: 7,
                sizeRange: [12, 40],
                rotationRange: [-25, 25],
                textStyle: {
                    color() {
                        const palette = ["#ff7b9f", "#6fdfff", "#25d3b6", "#ffd166", "#9b8cff"];
                        return palette[Math.floor(Math.random() * palette.length)];
                    },
                    emphasis: { shadowBlur: 10, shadowColor: "#ffffff" },
                },
                data: words,
            },
            {
                type: "pie",
                radius: ["0%", "23%"],
                center: ["86%", "82%"],
                label: { show: false },
                itemStyle: {
                    borderColor: "rgba(7,17,27,0.9)",
                    borderWidth: 2,
                },
                data: [
                    { value: negative, name: "负面抱怨", itemStyle: { color: "#ff6f91" } },
                    { value: neutral, name: "中性吐槽", itemStyle: { color: "#ffd166" } },
                    { value: solve, name: "寻找解决", itemStyle: { color: "#25d3b6" } },
                ],
            },
        ],
    });
}

function initUserProfile(profile) {
    const chart = echarts.init(document.getElementById("user-profile-panel"));
    window.addEventListener("resize", () => chart.resize());

    chart.setOption({
        backgroundColor: "transparent",
        tooltip: {},
        radar: {
            indicator: profile.radar.indicator,
            center: ["50%", "42%"],
            radius: "58%",
            splitNumber: 4,
            splitArea: {
                areaStyle: {
                    color: [
                        "rgba(0,0,0,0)",
                        "rgba(111,223,255,0.03)",
                        "rgba(111,223,255,0.06)",
                        "rgba(255,209,102,0.05)",
                    ],
                },
            },
            axisName: {
                color: "#cdd7e3",
                fontSize: 10,
            },
            axisLine: { lineStyle: { color: "rgba(255,255,255,0.12)" } },
            splitLine: { lineStyle: { color: "rgba(255,255,255,0.08)" } },
        },
        graphic: [
            {
                type: "text",
                left: "center",
                bottom: "4%",
                style: {
                    text: "核心受众集中在高频进入复杂场景的青年用户",
                    fill: "#9cb1c8",
                    font: "12px Microsoft YaHei",
                },
            },
        ],
        series: [
            {
                type: "radar",
                symbol: "none",
                lineStyle: { width: 2, color: "#6fdfff" },
                areaStyle: { color: "rgba(111,223,255,0.28)" },
                data: [{ value: profile.radar.value, name: "核心用户画像" }],
            },
        ],
    });
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

function formatPercent(value) {
    return `${(value * 100).toFixed(1)}%`;
}

function formatNumber(value) {
    return Number(value).toLocaleString("zh-CN", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    });
}

function initFunnel(funnel, basis) {
    const panel = document.getElementById("funnel-roi-panel");
    const stage1 = (funnel?.[0]?.value || 100) / 100;
    const stage2 = (funnel?.[1]?.value || 28) / 100;
    const stage3 = (funnel?.[2]?.value || 22) / 100;
    const stage4 = (funnel?.[3]?.value || 9) / 100;
    const stage5 = (funnel?.[4]?.value || 3) / 100;

    const defaults = {
        dailyTraffic: 50000,
        needRate: clamp(stage2 / stage1, 0.05, 0.95),
        captureRate: clamp(stage3 / Math.max(stage2, 0.001), 0.05, 0.95),
        vipRate: clamp(stage4 / Math.max(stage3, 0.001), 0.05, 0.9),
        dealRate: clamp(stage5 / Math.max(stage4, 0.001), 0.03, 0.6),
        avgTicket: clamp(basis?.q1_avg_price || 130, 20, 1000),
        commissionRate: 0.08,
    };

    panel.innerHTML = `
        <div class="roi-interactive">
            <div class="roi-controls">
                ${createSliderCard("dailyTraffic", "日均客流", defaults.dailyTraffic, 5000, 150000, 1000, "人")}
                ${createSliderCard("needRate", "导航触发率", defaults.needRate, 0.05, 0.95, 0.01, "%")}
                ${createSliderCard("captureRate", "系统接管率", defaults.captureRate, 0.05, 0.95, 0.01, "%")}
                ${createSliderCard("vipRate", "导向核心商户率", defaults.vipRate, 0.05, 0.9, 0.01, "%")}
                ${createSliderCard("dealRate", "成交转化率", defaults.dealRate, 0.03, 0.6, 0.01, "%")}
                ${createSliderCard("avgTicket", "核心商户客单价", defaults.avgTicket, 20, 800, 1, "元")}
                ${createSliderCard("commissionRate", "平台抽佣率", defaults.commissionRate, 0.01, 0.3, 0.01, "%")}
            </div>
            <div class="roi-bottom">
                <div class="funnel-list" id="funnel-list"></div>
                <div class="roi-stats" id="roi-stats"></div>
            </div>
        </div>
    `;

    const inputs = [...panel.querySelectorAll("input[type='range']")];
    const update = () => {
        const state = {};
        inputs.forEach((input) => {
            state[input.name] = Number(input.value);
            const valueNode = panel.querySelector(`[data-value-for="${input.name}"]`);
            if (valueNode) {
                valueNode.textContent = input.dataset.unit === "%" ? formatPercent(state[input.name]) : `${formatNumber(state[input.name])}${input.dataset.unit}`;
            }
        });

        const s1 = state.dailyTraffic;
        const s2 = s1 * state.needRate;
        const s3 = s2 * state.captureRate;
        const s4 = s3 * state.vipRate;
        const s5 = s4 * state.dealRate;

        const stages = [
            { label: "全域潜在客流", value: s1, color: "#9eb0c4" },
            { label: "触发导航需求客流", value: s2, color: "#ff7b9f" },
            { label: "被系统有效接管客流", value: s3, color: "#6fdfff" },
            { label: "导向核心商户客流", value: s4, color: "#ffbd73" },
            { label: "实际成交订单", value: s5, color: "#ffd166" },
        ];

        const max = Math.max(s1, 1);
        panel.querySelector("#funnel-list").innerHTML = stages
            .map(
                (stage) => `
                    <div class="funnel-row">
                        <div class="funnel-meta">
                            <strong>${stage.label}</strong>
                            <span>${formatNumber(stage.value)}</span>
                        </div>
                        <div class="funnel-track">
                            <div class="funnel-fill" style="width:${(stage.value / max) * 100}%;background:${stage.color};"></div>
                        </div>
                    </div>
                `
            )
            .join("");

        const gmv = s5 * state.avgTicket;
        const revenue = gmv * state.commissionRate;
        const monthRevenue = revenue * 30;
        const perThousand = s1 > 0 ? (revenue / s1) * 1000 : 0;

        panel.querySelector("#roi-stats").innerHTML = `
            <div class="roi-stat">
                <strong>单日 GMV 增量</strong>
                <span>${formatNumber(gmv)} 元</span>
            </div>
            <div class="roi-stat">
                <strong>单日平台收入</strong>
                <span>${formatNumber(revenue)} 元</span>
            </div>
            <div class="roi-stat">
                <strong>月度收入测算</strong>
                <span>${formatNumber(monthRevenue)} 元</span>
            </div>
        `;

        const topValue = document.getElementById("top-roi-val");
        const topLabel = document.getElementById("top-roi-label");
        if (topValue) topValue.textContent = formatPercent(s5 / Math.max(s1, 1));
        if (topLabel) topLabel.textContent = `每千客流收入 ${formatNumber(perThousand)} 元`;
    };

    inputs.forEach((input) => input.addEventListener("input", update));
    update();
}

function createSliderCard(name, label, value, min, max, step, unit) {
    return `
        <div class="slider-card">
            <label>
                <strong>${label}</strong>
                <span data-value-for="${name}"></span>
            </label>
            <input
                type="range"
                name="${name}"
                min="${min}"
                max="${max}"
                step="${step}"
                value="${value}"
                data-unit="${unit}"
            >
        </div>
    `;
}
