/*
 * @Description: 侧边栏「来访者」卡片：按 IP 定位算距离 + 欢迎语
 * @Author: 5t5
 * @Time: 2024/1/5 14:18
 *
 * 2026-12-31 重构（在修掉腾讯地图 key 失效那次的基础上重写）：
 *  - 腾讯 apis.map.qq.com 的 key 早已失效（status 105），改成三个免 key、带 CORS 的接口链式兜底；
 *  - 原来是 JSONP 还没回来就同步调 showWelcome()，首访必抛 TypeError；现在是 async/await；
 *  - 缓存只认带经纬度的记录（旧版接口写进去的 {status:105} 会被丢弃重拉）；
 *  - 全部接口都挂了就只显示时段问候，不抛错、不写坏缓存；
 *  - 坐标与文案的对应关系保持不变，只把大片 switch 收敛成 Map。
 */
(() => {
  const CACHE_KEY = 'ipLocation';
  const CACHE_DAYS = 1;
  const TIMEOUT = 6000;

  // 兜底接口只给国家代码，而欢迎语是按中文国名写的
  const COUNTRY_ZH = { CN: '中国', JP: '日本', US: '美国', GB: '英国', RU: '俄罗斯', FR: '法国', DE: '德国', AU: '澳大利亚', CA: '加拿大' };

  // 省份 → 欢迎语（城市级文案另用 CITY_TEXT 覆盖）
  const PROVINCE_TEXT = new Map([
    ['北京市', '北——京——欢迎你~~~'],
    ['天津市', '讲段相声吧'],
    ['河北省', '山势巍巍成壁垒，天下雄关铁马金戈由此向，无限江山'],
    ['山西省', '展开坐具长三尺，已占山河五百余'],
    ['内蒙古自治区', '天苍苍，野茫茫，风吹草低见牛羊'],
    ['辽宁省', '我想吃烤鸡架！'],
    ['吉林省', '状元阁就是东北烧烤之王'],
    ['黑龙江省', '很喜欢哈尔滨大剧院'],
    ['上海市', '众所周知，中国只有两个城市'],
    ['江苏省', '散装是必须要散装的'],
    ['浙江省', '东风渐绿西湖柳，雁已还人未南归'],
    ['河南省', '可否带我品尝河南烩面啦？'],
    ['安徽省', '蚌埠住了，芜湖起飞'],
    ['福建省', '井邑白云间，岩城远带山'],
    ['江西省', '落霞与孤鹜齐飞，秋水共长天一色'],
    ['山东省', '遥望齐州九点烟，一泓海水杯中泻'],
    ['湖北省', '来碗热干面~'],
    ['湖南省', '74751，长沙斯塔克'],
    ['广东省', '来两斤福建人~'],
    ['广西壮族自治区', '桂林山水甲天下'],
    ['海南省', '朝观日出逐白浪，夕看云起收霞光'],
    ['四川省', '康康川妹子'],
    ['贵州省', '茅台，学生，再塞200'],
    ['云南省', '玉龙飞舞云缠绕，万仞冰川直耸天'],
    ['西藏自治区', '躺在茫茫草原上，仰望蓝天'],
    ['陕西省', '来份臊子面加馍'],
    ['甘肃省', '羌笛何须怨杨柳，春风不度玉门关'],
    ['青海省', '牛肉干和老酸奶都好好吃'],
    ['宁夏回族自治区', '大漠孤烟直，长河落日圆'],
    ['新疆维吾尔自治区', '驼铃古道丝绸路，胡马犹闻唐汉风'],
    ['台湾省', '我在这头，大陆在那头'],
    ['香港特别行政区', '永定贼有残留地鬼嚎，迎击光非岁玉'],
    ['澳门特别行政区', '性感荷官，在线发牌'],
  ]);

  // 「城市」或「省份|城市」→ 城市级欢迎语（比省份文案更细）
  const CITY_TEXT = new Map([
    ['江苏省|南京市', '这是我挺想去的城市啦'],
    ['江苏省|苏州市', '上有天堂，下有苏杭'],
    ['河南省|郑州市', '豫州之域，天地之中'],
    ['河南省|南阳市', '臣本布衣，躬耕于南阳此南阳非彼南阳！'],
    ['河南省|驻马店市', '峰峰有奇石，石石挟仙气嵖岈山的花很美哦！'],
    ['河南省|开封市', '刚正不阿包青天'],
    ['河南省|洛阳市', '洛阳牡丹甲天下'],
    ['湖北省|黄冈市', '红安将军县！辈出将才！'],
    ['广东省|广州市', '看小蛮腰，喝早茶了嘛~'],
    ['广东省|深圳市', '今天你996了嘛~'],
    ['广东省|阳江市', '阳春合水！博主家乡~ 欢迎来玩~'],
  ]);

  const FOREIGN_TEXT = new Map([
    ['日本', 'よろしく，一起去看樱花吗'],
    ['美国', 'Let us live in peace!'],
    ['英国', '想同你一起夜乘伦敦眼'],
    ['俄罗斯', '干了这瓶伏特加！'],
    ['法国', "C'est La Vie"],
    ['德国', 'Die Zeit verging im Fluge.'],
    ['澳大利亚', '一起去大堡礁吧！'],
    ['加拿大', '拾起一片落叶赠予你'],
  ]);

  // ---------- 定位 ----------

  const fetchJSON = async (url) => {
    const res = await fetch(url, {
      signal: AbortSignal.timeout ? AbortSignal.timeout(TIMEOUT) : undefined,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };

  /** 统一成 { ip, nation, province, city, lat, lng } */
  const normalize = ({ ip = '', nation = '', province = '', city = '', lat, lng }) => ({
    ip,
    nation,
    province,
    city,
    lat,
    lng,
  });

  // 顺序尝试，前一个挂了/限流就换下一个（ipwho.is 免费额度容易 429）
  const PROVIDERS = [
    async () => {
      const d = await fetchJSON('https://ipwho.is/?lang=zh-CN');
      if (d.success === false || d.latitude == null) throw new Error(d.message || 'ipwho bad data');
      return normalize({ ip: d.ip, nation: d.country, province: d.region, city: d.city, lat: d.latitude, lng: d.longitude });
    },
    async () => {
      const d = await fetchJSON('https://api.ip.sb/geoip');
      if (d.latitude == null) throw new Error('ip.sb bad data');
      return normalize({ ip: d.ip, nation: COUNTRY_ZH[d.country_code] || d.country, province: d.region, city: d.city, lat: d.latitude, lng: d.longitude });
    },
    async () => {
      const d = await fetchJSON('https://get.geojs.io/v1/ip/geo.json');
      if (!d.latitude) throw new Error('geojs bad data');
      return normalize({ ip: d.ip, nation: COUNTRY_ZH[d.country_code] || d.country, province: d.region, city: d.city, lat: Number(d.latitude), lng: Number(d.longitude) });
    },
  ];

  const locate = async () => {
    for (const provider of PROVIDERS) {
      try {
        return await provider();
      } catch {
        /* 换下一个 */
      }
    }
    throw new Error('all ip providers failed');
  };

  const readCache = () => {
    try {
      const cached = window.saveToLocal?.get(CACHE_KEY);
      if (cached?.lat != null && cached?.lng != null) return cached;
    } catch {
      /* 存储不可用就当没缓存 */
    }
    return null;
  };

  // ---------- 文案 ----------

  // 接口给的城市名不带「市」后缀，而文案表按「深圳市」这种写的
  const toCityName = (city) => (!city ? '' : /[市州盟旗]$/.test(city) ? city : `${city}市`);

  const welcomeText = (info) => {
    if (info.nation && info.nation !== '中国') {
      return FOREIGN_TEXT.get(info.nation) ?? '带我去你的国家逛逛吧';
    }
    const city = toCityName(info.city);
    return CITY_TEXT.get(`${info.province}|${city}`) ?? PROVINCE_TEXT.get(info.province) ?? '带我去你的城市逛逛吧！';
  };

  const timeGreeting = () => {
    const h = new Date().getHours();
    const text =
      h >= 5 && h < 11 ? '🌤️ 早上好，一日之计在于晨'
      : h >= 11 && h < 13 ? '☀️ 中午好，记得午休喔~'
      : h >= 13 && h < 17 ? '🕞 下午好，饮茶先啦！'
      : h >= 17 && h < 19 ? '🚶‍♂️ 即将下班，记得按时吃饭~'
      : h >= 19 ? '🌙 晚上好，夜生活嗨起来！'
      : '夜深了，早点休息，少熬夜';
    return `<span class="welcome-time">${text}</span>`;
  };

  // ---------- 渲染 ----------

  /** 球面距离（公里）：博主坐标来自 widget.yml 注入的全局 longitude / Latitude */
  const distance = (lng1, lat1, lng2, lat2) => {
    const rad = (deg) => (deg * Math.PI) / 180;
    const [a, b] = [
      [Math.cos(rad(lat1)) * Math.cos(rad(lng1)), Math.cos(rad(lat1)) * Math.sin(rad(lng1)), Math.sin(rad(lat1))],
      [Math.cos(rad(lat2)) * Math.cos(rad(lng2)), Math.cos(rad(lat2)) * Math.sin(rad(lng2)), Math.sin(rad(lat2))],
    ];
    const chord = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    return Math.round(Math.asin(chord / 2) * 2 * 6371);
  };

  const HIGHLIGHT = 'style="color: var(--icat-card-welcome); font-weight: bold;"';

  const render = (info) => {
    const box = document.getElementById('welcome-info');
    if (!box) return;

    const greeting = timeGreeting();
    if (!info) {
      box.innerHTML = `<span>热烈欢迎来自不知何方的喵友</span><br>${greeting}`;
      return;
    }

    const isCN = info.nation === '中国';
    const where = isCN ? [info.province, toCityName(info.city)].filter(Boolean).join(' ') : info.nation;
    const distanceLine = isCN
      ? `<span>您当前位置距博主约 <b><span ${HIGHLIGHT}>${distance(longitude, Latitude, info.lng, info.lat)}</span></b> 公里！</span><br>`
      : '';

    box.innerHTML = `
      <span>热烈欢迎来自~</span><br>
      <span><span ${HIGHLIGHT}>${where}</span> 的喵友</span><br>
      <span class="welcome-message">${welcomeText(info)}</span><br>
      ${distanceLine}
      ${info.ip ? `<span>您的IP地址为：${info.ip}</span><br>` : ''}
      ${greeting}`;
  };

  window.welcometxmap = async () => {
    const cached = readCache();
    if (cached) return render(cached);

    try {
      const info = await locate();
      window.saveToLocal?.set(CACHE_KEY, info, CACHE_DAYS);
      render(info);
    } catch {
      render(null);
    }
  };
})();
