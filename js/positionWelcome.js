/*
 * @Description: 个性定位欢迎语
 * @Author: 5t5
 * @Time: 2024/1/5 14:18
 *
 * 2026-12-31 改版：原来的腾讯地图 IP 定位接口（apis.map.qq.com）key 已失效（返回 status 105），
 * 而且原来的写法是 JSONP 异步回来之前就同步调 showWelcome()，必抛
 * "Cannot read properties of undefined (reading 'location')"，卡片一直是空的。
 * 现在改用免 key、支持 CORS 的 ipwho.is（?lang=zh-CN 返回中文地名），
 * 拉不到就只显示时段问候，不再抛错。
 */
(function () {
  'use strict';

  var CACHE_KEY = 'ipLocation';
  var CACHE_DAYS = 1;

  // 国家代码 → 中文国名（仅用于兜底接口，那句欢迎语是按中文国名 switch 的）
  var COUNTRY_ZH = {
    CN: '中国', JP: '日本', US: '美国', GB: '英国', RU: '俄罗斯',
    FR: '法国', DE: '德国', AU: '澳大利亚', CA: '加拿大',
  };

  // 依次尝试的定位接口：都免 key、都带 CORS。
  // 第一个返回中文地名（ipwho.is 免费额度会 429，所以要后面两个兜底）
  var PROVIDERS = [
    function () {
      return fetchJSON('https://ipwho.is/?lang=zh-CN').then(function (d) {
        if (d.success === false || d.latitude == null) throw new Error('ipwho: ' + (d.message || 'bad data'));
        return norm(d.ip, d.country, d.region, d.city, '', d.latitude, d.longitude);
      });
    },
    function () {
      return fetchJSON('https://api.ip.sb/geoip').then(function (d) {
        if (d.latitude == null) throw new Error('ip.sb: bad data');
        return norm(d.ip, COUNTRY_ZH[d.country_code] || d.country, d.region, d.city, '', d.latitude, d.longitude);
      });
    },
    function () {
      return fetchJSON('https://get.geojs.io/v1/ip/geo.json').then(function (d) {
        if (!d.latitude) throw new Error('geojs: bad data');
        return norm(d.ip, COUNTRY_ZH[d.country_code] || d.country, d.region, d.city, '', +d.latitude, +d.longitude);
      });
    },
  ];

  function fetchJSON(url) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl && setTimeout(function () { ctrl.abort(); }, 6000);
    return fetch(url, ctrl ? { signal: ctrl.signal } : undefined)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .finally(function () { if (timer) clearTimeout(timer); });
  }

  function norm(ip, nation, province, city, district, lat, lng) {
    return {
      ip: ip || '',
      nation: nation || '',
      province: province || '',
      city: city || '',
      district: district || '', // 这几个接口都不给区县
      lat: lat,
      lng: lng,
    };
  }

  // 链式尝试：某个接口挂了 / 限流就换下一个；全挂了 reject，由调用方降级
  function fetchLocation(index) {
    var i = index || 0;
    if (i >= PROVIDERS.length) return Promise.reject(new Error('all ip providers failed'));
    return PROVIDERS[i]().catch(function () {
      return fetchLocation(i + 1);
    });
  }

  // 只认带经纬度的缓存；旧版腾讯接口写进去的 {status:105,...} 会被判为无效并重拉
  function readCache() {
    try {
      var cached = window.saveToLocal.get(CACHE_KEY);
      if (cached && cached.lat != null && cached.lng != null) return cached;
    } catch (e) {
      /* localStorage 不可用就当没有缓存 */
    }
    return null;
  }

  // 接口返回的地名不带「市」后缀（深圳），路由配置里的文案是按「深圳市」写的
  function cityName(city) {
    if (!city) return '';
    return /[市州盟旗]$/.test(city) ? city : city + '市';
  }

  function getDistance(e1, n1, e2, n2) {
    var R = 6371;
    var sin = Math.sin, cos = Math.cos, asin = Math.asin, PI = Math.PI, hypot = Math.hypot;
    function point(lng, lat) {
      lng *= PI / 180;
      lat *= PI / 180;
      return { x: cos(lat) * cos(lng), y: cos(lat) * sin(lng), z: sin(lat) };
    }
    var a = point(e1, n1);
    var b = point(e2, n2);
    var c = hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    return Math.round(asin(c / 2) * 2 * R);
  }

  function timeGreeting() {
    var h = new Date().getHours();
    if (h >= 5 && h < 11) return "<span class='welcome-time'>🌤️ 早上好，一日之计在于晨</span>";
    if (h >= 11 && h < 13) return "<span class='welcome-time'>☀️ 中午好，记得午休喔~</span>";
    if (h >= 13 && h < 17) return "<span class='welcome-time'>🕞 下午好，饮茶先啦！</span>";
    if (h >= 17 && h < 19) return "<span class='welcome-time'>🚶‍♂️ 即将下班，记得按时吃饭~</span>";
    if (h >= 19) return "<span class='welcome-time'>🌙 晚上好，夜生活嗨起来！</span>";
    return "<span class='welcome-time'>夜深了，早点休息，少熬夜</span>";
  }

  // 省份 / 城市的欢迎语
  function welcomeText(info) {
    var province = info.province;
    var city = cityName(info.city);
    var district = info.district;
    var posdesc;

    switch (info.nation) {
      case "日本": return "よろしく，一起去看樱花吗";
      case "美国": return "Let us live in peace!";
      case "英国": return "想同你一起夜乘伦敦眼";
      case "俄罗斯": return "干了这瓶伏特加！";
      case "法国": return "C'est La Vie";
      case "德国": return "Die Zeit verging im Fluge.";
      case "澳大利亚": return "一起去大堡礁吧！";
      case "加拿大": return "拾起一片枫叶赠予你";
      case "中国": break;
      default: return "带我去你的国家逛逛吧";
    }

    switch (province) {
      case "北京市": return "北——京——欢迎你~~~";
      case "天津市": return "讲段相声吧";
      case "河北省": return "山势巍巍成壁垒，天下雄关铁马金戈由此向，无限江山";
      case "山西省": return "展开坐具长三尺，已占山河五百余";
      case "内蒙古自治区": return "天苍苍，野茫茫，风吹草低见牛羊";
      case "辽宁省": return "我想吃烤鸡架！";
      case "吉林省": return "状元阁就是东北烧烤之王";
      case "黑龙江省": return "很喜欢哈尔滨大剧院";
      case "上海市": return "众所周知，中国只有两个城市";
      case "江苏省":
        if (city === "南京市") return "这是我挺想去的城市啦";
        if (city === "苏州市") return "上有天堂，下有苏杭";
        return "散装是必须要散装的";
      case "浙江省": return "东风渐绿西湖柳，雁已还人未南归";
      case "河南省":
        switch (city) {
          case "郑州市": return "豫州之域，天地之中";
          case "南阳市": return "臣本布衣，躬耕于南阳此南阳非彼南阳！";
          case "驻马店市": return "峰峰有奇石，石石挟仙气嵖岈山的花很美哦！";
          case "开封市": return "刚正不阿包青天";
          case "洛阳市": return "洛阳牡丹甲天下";
          default: return "可否带我品尝河南烩面啦？";
        }
      case "安徽省": return "蚌埠住了，芜湖起飞";
      case "福建省": return "井邑白云间，岩城远带山";
      case "江西省": return "落霞与孤鹜齐飞，秋水共长天一色";
      case "山东省": return "遥望齐州九点烟，一泓海水杯中泻";
      case "湖北省": return city === "黄冈市" ? "红安将军县！辈出将才！" : "来碗热干面~";
      case "湖南省": return "74751，长沙斯塔克";
      case "广东省":
        if (city === "广州市") return "看小蛮腰，喝早茶了嘛~";
        if (city === "深圳市") {
          return district === "坪山区" ? "好巧！博主也在坪山区生活喔~" : "今天你996了嘛~";
        }
        if (city === "阳江市") return "阳春合水！博主家乡~ 欢迎来玩~";
        return "来两斤福建人~";
      case "广西壮族自治区": return "桂林山水甲天下";
      case "海南省": return "朝观日出逐白浪，夕看云起收霞光";
      case "四川省": return "康康川妹子";
      case "贵州省": return "茅台，学生，再塞200";
      case "云南省": return "玉龙飞舞云缠绕，万仞冰川直耸天";
      case "西藏自治区": return "躺在茫茫草原上，仰望蓝天";
      case "陕西省": return "来份臊子面加馍";
      case "甘肃省": return "羌笛何须怨杨柳，春风不度玉门关";
      case "青海省": return "牛肉干和老酸奶都好好吃";
      case "宁夏回族自治区": return "大漠孤烟直，长河落日圆";
      case "新疆维吾尔自治区": return "驼铃古道丝绸路，胡马犹闻唐汉风";
      case "台湾省": return "我在这头，大陆在那头";
      case "香港特别行政区": return "永定贼有残留地鬼嚎，迎击光非岁玉";
      case "澳门特别行政区": return "性感荷官，在线发牌";
      default: posdesc = "带我去你的城市逛逛吧！";
    }
    return posdesc;
  }

  function render(html) {
    var el = document.getElementById("welcome-info");
    if (el) el.innerHTML = html;
  }

  function showWelcome(info) {
    var timeChange = timeGreeting();

    // 定位失败：只给时段问候，不要整块空白
    if (!info) {
      render("<span>热烈欢迎来自不知何方的喵友</span><br>" + timeChange);
      return;
    }

    var pos = info.nation;
    var geo = '';
    if (info.nation === "中国") {
      pos = [info.province, cityName(info.city), info.district].filter(Boolean).join(" ");
      geo =
        "您当前位置距博主约 <b><span style=\"color: var(--icat-card-welcome);font-weight: bold;\">" +
        getDistance(longitude, Latitude, info.lng, info.lat) +
        "</span></b> 公里！<br>";
    }

    render(
      "<span>热烈欢迎来自~</span><br>" +
      "<span><span style=\"color: var(--icat-card-welcome);font-weight: bold;\">" + pos + "</span> 的喵友</span><br>" +
      "<span class=\"welcome-message\">" + welcomeText(info) + "</span><br>" +
      geo +
      (info.ip ? "<span>您的IP地址为：" + info.ip + "</span><br>" : "") +
      timeChange
    );
  }

  window.welcometxmap = function () {
    var cached = readCache();
    if (cached) {
      showWelcome(cached);
      return;
    }
    fetchLocation(0)
      .then(function (info) {
        window.saveToLocal.set(CACHE_KEY, info, CACHE_DAYS);
        showWelcome(info);
      })
      .catch(function () {
        showWelcome(null);
      });
  };
})();
