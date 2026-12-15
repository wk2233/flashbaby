/* =========================================================
   闪光宝贝 · SHINING BABIES — card-art.js
   Lightweight high-DPI SVG illustrations for Boys, Pets & Monsters
   ========================================================= */

const CARD_ART_SVG = (() => {
  function svgUri(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function frame({ id, bg1, bg2, bg3, accent, accent2, stars = true, ring = true, body }) {
    const starDots = stars
      ? '<g fill="#ffffff" opacity="0.72">' +
          '<circle cx="34" cy="48" r="1.4"/><circle cx="166" cy="54" r="1.8"/>' +
          '<circle cx="28" cy="142" r="1.1"/><circle cx="174" cy="160" r="1.5"/>' +
          '<circle cx="52" cy="24" r="1.2"/><circle cx="148" cy="28" r="1.3"/>' +
          '<path d="M156 82l2.5 5.5 5.5 2.5-5.5 2.5-2.5 5.5-2.5-5.5-5.5-2.5 5.5-2.5z" fill="' + accent2 + '" opacity="0.85"/>' +
          '<path d="M40 94l2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2z" fill="' + accent + '" opacity="0.8"/>' +
        '</g>'
      : '';
    const magicRing = ring
      ? '<circle cx="100" cy="136" r="68" fill="none" stroke="' + accent + '" stroke-opacity="0.32" stroke-width="1.4" stroke-dasharray="6 5"/>' +
        '<circle cx="100" cy="136" r="54" fill="none" stroke="' + accent2 + '" stroke-opacity="0.22" stroke-width="1"/>'
      : '';

    return svgUri(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300">' +
        '<defs>' +
          '<linearGradient id="bg_' + id + '" x1="0" y1="0" x2="0.4" y2="1">' +
            '<stop offset="0%" stop-color="' + bg1 + '"/>' +
            '<stop offset="55%" stop-color="' + bg2 + '"/>' +
            '<stop offset="100%" stop-color="' + bg3 + '"/>' +
          '</linearGradient>' +
          '<radialGradient id="halo_' + id + '" cx="50%" cy="44%" r="54%">' +
            '<stop offset="0%" stop-color="' + accent + '" stop-opacity="0.58"/>' +
            '<stop offset="55%" stop-color="' + accent2 + '" stop-opacity="0.18"/>' +
            '<stop offset="100%" stop-color="' + bg3 + '" stop-opacity="0"/>' +
          '</radialGradient>' +
          '<linearGradient id="skin_' + id + '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#ffe7d8"/>' +
            '<stop offset="100%" stop-color="#f7c7b0"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect width="200" height="300" fill="url(#bg_' + id + ')"/>' +
        '<rect width="200" height="300" fill="url(#halo_' + id + ')"/>' +
        magicRing +
        starDots +
        body +
      '</svg>'
    );
  }

  /* ---------------- 男角色 (4 张) ---------------- */
  const r_boy_qiyue = frame({
    id: 'qiyue', bg1: '#15234a', bg2: '#1a386b', bg3: '#091129',
    accent: '#6ec8ff', accent2: '#ffe08a',
    body:
      /* 披风与肩甲 */
      '<path d="M50 288 L64 176 Q100 156 136 176 L150 288 Z" fill="#1e498a" stroke="#7dd3fc" stroke-width="1.6"/>' +
      '<path d="M62 184 L100 202 L138 184 L132 252 L100 264 L68 252 Z" fill="#e2ecf8" stroke="#60a5fa" stroke-width="1.6"/>' +
      /* 手持星纹圆盾 */
      '<circle cx="144" cy="212" r="34" fill="#1b3a70" stroke="#ffe08a" stroke-width="2.5"/>' +
      '<circle cx="144" cy="212" r="24" fill="none" stroke="#7dd3fc" stroke-width="1.4"/>' +
      '<path d="M144 195 L148 208 L161 212 L148 216 L144 229 L140 216 L127 212 L140 208 Z" fill="#ffe08a"/>' +
      /* 颈部与头部 */
      '<rect x="92" y="152" width="16" height="22" rx="6" fill="url(#skin_qiyue)"/>' +
      '<path d="M64 114 C64 78 136 78 136 114 C136 144 120 158 100 160 C80 158 64 144 64 114 Z" fill="url(#skin_qiyue)"/>' +
      /* 银蓝短发 */
      '<path d="M58 118 C54 78 82 54 104 58 C132 54 148 80 142 120 C134 102 126 94 116 98 L108 112 L100 94 L86 112 L80 96 C70 100 64 108 58 118 Z" fill="#3a66b5"/>' +
      '<path d="M74 68 Q102 52 130 72" fill="none" stroke="#a5d8ff" stroke-width="2.2" stroke-linecap="round"/>' +
      /* 眼神 */
      '<ellipse cx="86" cy="122" rx="5.5" ry="6.5" fill="#1e3a8a"/><circle cx="88" cy="120" r="2" fill="#fff"/>' +
      '<ellipse cx="114" cy="122" rx="5.5" ry="6.5" fill="#1e3a8a"/><circle cx="116" cy="120" r="2" fill="#fff"/>' +
      '<path d="M92 140 Q100 145 108 140" fill="none" stroke="#c77b68" stroke-width="1.8" stroke-linecap="round"/>',
  });

  const r_boy_yuchen = frame({
    id: 'yuchen', bg1: '#1d1244', bg2: '#2d1c6e', bg3: '#0c0722',
    accent: '#a78bfa', accent2: '#7df9ff',
    body:
      /* 星术长袍 */
      '<path d="M48 288 L72 172 L128 172 L152 288 Z" fill="#2c1d5e" stroke="#a78bfa" stroke-width="1.6"/>' +
      '<path d="M84 174 L100 260 L116 174" fill="#1b1140" stroke="#7df9ff" stroke-width="1.2"/>' +
      /* 悬浮法杖与星晶 */
      '<line x1="48" y1="84" x2="48" y2="286" stroke="#c4b5fd" stroke-width="3.2" stroke-linecap="round"/>' +
      '<polygon points="48,54 62,74 48,94 34,74" fill="#7df9ff" stroke="#fff" stroke-width="1.5"/>' +
      '<circle cx="48" cy="74" r="18" fill="none" stroke="#a78bfa" stroke-width="1.3" stroke-dasharray="3 3"/>' +
      /* 头脸 */
      '<rect x="92" y="150" width="16" height="22" rx="6" fill="url(#skin_yuchen)"/>' +
      '<path d="M66 114 C66 80 134 80 134 114 C134 142 118 156 100 158 C82 156 66 142 66 114 Z" fill="url(#skin_yuchen)"/>' +
      /* 紫黑微长发 */
      '<path d="M60 124 C56 80 78 54 102 56 C128 54 144 80 140 124 L132 104 L118 114 L104 92 L88 114 L74 100 Z" fill="#281d4f"/>' +
      /* 单片星光眼镜 */
      '<circle cx="114" cy="122" r="9.5" fill="rgba(125,249,255,0.18)" stroke="#7df9ff" stroke-width="1.4"/>' +
      '<ellipse cx="86" cy="122" rx="5" ry="6" fill="#4c1d95"/><circle cx="88" cy="120" r="1.8" fill="#fff"/>' +
      '<ellipse cx="114" cy="122" rx="5" ry="6" fill="#4c1d95"/><circle cx="116" cy="120" r="1.8" fill="#fff"/>' +
      '<path d="M93 139 Q100 143 107 139" fill="none" stroke="#c77b68" stroke-width="1.6" stroke-linecap="round"/>',
  });

  const sr_boy_linfeng = frame({
    id: 'linfeng', bg1: '#0a2a38', bg2: '#134e5e', bg3: '#071722',
    accent: '#5eead4', accent2: '#ffd166',
    body:
      /* 疾风剑气弧线 */
      '<path d="M24 218 Q100 112 178 96" fill="none" stroke="#5eead4" stroke-width="4" stroke-opacity="0.55" stroke-linecap="round"/>' +
      '<path d="M36 234 Q112 132 184 126" fill="none" stroke="#ffd166" stroke-width="2" stroke-opacity="0.7" stroke-linecap="round"/>' +
      /* 剑刃 */
      '<polygon points="154,68 164,74 124,206 116,202" fill="#e6fffa" stroke="#5eead4" stroke-width="1.4"/>' +
      '<rect x="110" y="198" width="22" height="5" rx="2" transform="rotate(24 121 200)" fill="#ffd166"/>' +
      /* 剑客风衣 */
      '<path d="M52 288 L68 172 Q100 158 132 172 L148 288 Z" fill="#133d4b" stroke="#5eead4" stroke-width="1.8"/>' +
      '<path d="M74 174 L100 226 L126 174" fill="#0c2630" stroke="#ffd166" stroke-width="1.5"/>' +
      /* 头部与飘逸青发 */
      '<rect x="92" y="148" width="16" height="22" rx="6" fill="url(#skin_linfeng)"/>' +
      '<path d="M66 112 C66 78 134 78 134 112 C134 140 118 154 100 156 C82 154 66 140 66 112 Z" fill="url(#skin_linfeng)"/>' +
      '<path d="M54 118 C54 74 80 50 106 54 C134 52 152 78 144 120 L132 98 L116 110 L102 86 L84 112 L72 96 Z" fill="#0f766e"/>' +
      '<path d="M134 86 Q158 92 162 122 Q144 110 136 106 Z" fill="#14b8a6"/>' +
      '<ellipse cx="86" cy="120" rx="5.5" ry="6" fill="#0f766e"/><circle cx="88" cy="118" r="2" fill="#fff"/>' +
      '<ellipse cx="114" cy="120" rx="5.5" ry="6" fill="#0f766e"/><circle cx="116" cy="118" r="2" fill="#fff"/>' +
      '<path d="M92 138 L108 136" fill="none" stroke="#c27462" stroke-width="1.8" stroke-linecap="round"/>',
  });

  const ssr_boy_xuanyang = frame({
    id: 'xuanyang', bg1: '#3a1a0a', bg2: '#6b2c12', bg3: '#180907',
    accent: '#ffd166', accent2: '#ff7b54',
    body:
      /* 背后炽金光翼 */
      '<path d="M100 162 L24 88 L44 150 L20 184 L82 192 Z" fill="rgba(255,209,102,0.28)" stroke="#ffd166" stroke-width="1.8"/>' +
      '<path d="M100 162 L176 88 L156 150 L180 184 L118 192 Z" fill="rgba(255,209,102,0.28)" stroke="#ffd166" stroke-width="1.8"/>' +
      /* 金红圣铠 */
      '<path d="M44 288 L60 168 L140 168 L156 288 Z" fill="#7c2d12" stroke="#ffd166" stroke-width="2"/>' +
      '<polygon points="100,174 128,208 100,264 72,208" fill="#fbbf24" fill-opacity="0.24" stroke="#ffe08a" stroke-width="1.8"/>' +
      /* 巨型圣盾 */
      '<path d="M126 176 L174 186 L166 244 L144 266 L122 244 Z" fill="#451a03" stroke="#ffd166" stroke-width="2.6"/>' +
      '<path d="M148 196 L152 214 L164 218 L152 222 L148 240 L144 222 L132 218 L144 214 Z" fill="#fff3c4"/>' +
      /* 头部与金冠发 */
      '<rect x="92" y="146" width="16" height="22" rx="6" fill="url(#skin_xuanyang)"/>' +
      '<path d="M66 110 C66 76 134 76 134 110 C134 138 118 152 100 154 C82 152 66 138 66 110 Z" fill="url(#skin_xuanyang)"/>' +
      '<path d="M56 114 C56 72 80 48 102 52 C128 48 146 72 144 114 L130 92 L116 106 L100 82 L84 106 L70 92 Z" fill="#f59e0b"/>' +
      '<polygon points="100,44 110,60 100,68 90,60" fill="#fffbeb" stroke="#ffd166" stroke-width="1.5"/>' +
      '<ellipse cx="86" cy="118" rx="5.5" ry="6" fill="#9a3412"/><circle cx="88" cy="116" r="2" fill="#fff"/>' +
      '<ellipse cx="114" cy="118" rx="5.5" ry="6" fill="#9a3412"/><circle cx="116" cy="116" r="2" fill="#fff"/>' +
      '<path d="M91 136 Q100 142 109 136" fill="none" stroke="#b45309" stroke-width="1.8" stroke-linecap="round"/>',
  });

  /* ---------------- 宠物 (4 张) ---------------- */
  const pet_starfox = frame({
    id: 'starfox', bg1: '#23134c', bg2: '#3f1c73', bg3: '#110726',
    accent: '#ff8ec4', accent2: '#ffd166',
    body:
      /* 蓬松星尾 */
      '<path d="M116 226 C170 218 184 148 152 126 C132 148 134 176 116 196 Z" fill="#ff9ecb" stroke="#fff3c4" stroke-width="1.8"/>' +
      '<path d="M148 134 L156 146 L142 150 Z" fill="#fff8dc"/>' +
      /* 狐狸身体 */
      '<ellipse cx="96" cy="206" rx="38" ry="44" fill="#ffc2df" stroke="#fff" stroke-width="1.6"/>' +
      '<ellipse cx="96" cy="212" rx="22" ry="30" fill="#fff6fb"/>' +
      /* 尖耳与头部 */
      '<polygon points="62,126 52,70 88,104" fill="#ff8ec4" stroke="#fff" stroke-width="1.6"/>' +
      '<polygon points="130,126 140,70 104,104" fill="#ff8ec4" stroke="#fff" stroke-width="1.6"/>' +
      '<ellipse cx="96" cy="138" rx="40" ry="34" fill="#ffd6ea" stroke="#fff" stroke-width="1.6"/>' +
      /* 额头星纹与大眼 */
      '<path d="M96 114 L99 122 L107 125 L99 128 L96 136 L93 128 L85 125 L93 122 Z" fill="#ffd166"/>' +
      '<circle cx="80" cy="140" r="7" fill="#4c1d95"/><circle cx="82" cy="137" r="2.6" fill="#fff"/>' +
      '<circle cx="112" cy="140" r="7" fill="#4c1d95"/><circle cx="114" cy="137" r="2.6" fill="#fff"/>' +
      '<path d="M91 152 Q96 157 101 152" fill="none" stroke="#db2777" stroke-width="2" stroke-linecap="round"/>',
  });

  const pet_mochi = frame({
    id: 'mochi', bg1: '#122947', bg2: '#1c4966', bg3: '#091426',
    accent: '#7df9ff', accent2: '#a7f3d0',
    body:
      /* 飘浮云朵底座 */
      '<path d="M46 236 Q52 210 78 214 Q96 196 122 212 Q152 208 156 236 Q152 256 100 256 Q48 256 46 236 Z" fill="rgba(224,247,255,0.88)" stroke="#7df9ff" stroke-width="1.8"/>' +
      /* 圆滚滚猫咪 */
      '<ellipse cx="100" cy="176" rx="44" ry="40" fill="#ffffff" stroke="#a5f3fc" stroke-width="2"/>' +
      '<polygon points="62,150 56,110 86,134" fill="#ffffff" stroke="#a5f3fc" stroke-width="1.8"/>' +
      '<polygon points="138,150 144,110 114,134" fill="#ffffff" stroke="#a5f3fc" stroke-width="1.8"/>' +
      '<polygon points="66,144 62,120 80,136" fill="#fbcfe8"/>' +
      '<polygon points="134,144 138,120 120,136" fill="#fbcfe8"/>' +
      /* 四叶草铃铛 */
      '<circle cx="100" cy="206" r="7" fill="#34d399" stroke="#fff" stroke-width="1.4"/>' +
      /* 猫眼与腮红 */
      '<circle cx="82" cy="166" r="7" fill="#0e7490"/><circle cx="84" cy="163" r="2.5" fill="#fff"/>' +
      '<circle cx="118" cy="166" r="7" fill="#0e7490"/><circle cx="120" cy="163" r="2.5" fill="#fff"/>' +
      '<ellipse cx="70" cy="176" rx="6" ry="3.5" fill="#fda4af" opacity="0.65"/>' +
      '<ellipse cx="130" cy="176" rx="6" ry="3.5" fill="#fda4af" opacity="0.65"/>' +
      '<path d="M94 176 Q100 182 106 176" fill="none" stroke="#475569" stroke-width="2" stroke-linecap="round"/>',
  });

  const pet_shellturtle = frame({
    id: 'shellturtle', bg1: '#0e2c36', bg2: '#15505e', bg3: '#07171e',
    accent: '#67e8f9', accent2: '#fde047',
    body:
      /* 琉璃背甲 */
      '<path d="M44 198 C46 128 154 128 156 198 Z" fill="#0891b2" stroke="#a5f3fc" stroke-width="2.4"/>' +
      '<polygon points="100,136 126,162 116,192 84,192 74,162" fill="#22d3ee" fill-opacity="0.45" stroke="#fff" stroke-width="1.4"/>' +
      '<rect x="38" y="192" width="124" height="18" rx="9" fill="#fde68a" stroke="#f59e0b" stroke-width="1.6"/>' +
      /* 探出的小龟头与四肢 */
      '<ellipse cx="64" cy="220" rx="16" ry="12" fill="#6ee7b7" stroke="#fff" stroke-width="1.4"/>' +
      '<ellipse cx="136" cy="220" rx="16" ry="12" fill="#6ee7b7" stroke="#fff" stroke-width="1.4"/>' +
      '<circle cx="100" cy="112" r="26" fill="#6ee7b7" stroke="#fff" stroke-width="1.8"/>' +
      '<circle cx="90" cy="108" r="5.5" fill="#0f172a"/><circle cx="92" cy="106" r="2" fill="#fff"/>' +
      '<circle cx="110" cy="108" r="5.5" fill="#0f172a"/><circle cx="112" cy="106" r="2" fill="#fff"/>' +
      '<path d="M93 120 Q100 126 107 120" fill="none" stroke="#065f46" stroke-width="2" stroke-linecap="round"/>',
  });

  const sr_pet_kirin = frame({
    id: 'kirin', bg1: '#152447', bg2: '#25427a', bg3: '#0a1126',
    accent: '#ffd166', accent2: '#7df9ff',
    body:
      /* 光环祥云 */
      '<path d="M36 226 Q64 204 100 218 Q136 204 164 226" fill="none" stroke="#ffd166" stroke-width="2.6" stroke-linecap="round"/>' +
      /* 灵麟身躯与金鳞 */
      '<path d="M62 246 C62 184 138 184 138 246 Z" fill="#e0f2fe" stroke="#7df9ff" stroke-width="2"/>' +
      '<path d="M84 194 L100 242 L116 194" fill="#38bdf8" fill-opacity="0.35" stroke="#ffd166" stroke-width="1.4"/>' +
      /* 双玉角与头部 */
      '<path d="M82 94 L66 54 L92 84" fill="#ffd166" stroke="#fff" stroke-width="1.4"/>' +
      '<path d="M118 94 L134 54 L108 84" fill="#ffd166" stroke="#fff" stroke-width="1.4"/>' +
      '<ellipse cx="100" cy="130" rx="36" ry="38" fill="#f0f9ff" stroke="#7df9ff" stroke-width="2"/>' +
      '<path d="M64 118 Q48 134 62 152 M136 118 Q152 134 138 152" fill="none" stroke="#7df9ff" stroke-width="3" stroke-linecap="round"/>' +
      '<ellipse cx="86" cy="130" rx="6" ry="7" fill="#1d4ed8"/><circle cx="88" cy="127" r="2.2" fill="#fff"/>' +
      '<ellipse cx="114" cy="130" rx="6" ry="7" fill="#1d4ed8"/><circle cx="116" cy="127" r="2.2" fill="#fff"/>' +
      '<path d="M94 148 Q100 154 106 148" fill="none" stroke="#0284c7" stroke-width="2" stroke-linecap="round"/>',
  });

  /* ---------------- 怪物 (4 张) ---------------- */
  const mon_slime = frame({
    id: 'slime', bg1: '#14294a', bg2: '#1b4b7a', bg3: '#091326',
    accent: '#60a5fa', accent2: '#93c5fd',
    body:
      /* 凝胶波纹 */
      '<ellipse cx="100" cy="240" rx="64" ry="16" fill="rgba(96,165,250,0.22)"/>' +
      /* 半透明果冻史莱姆 */
      '<path d="M36 226 C34 146 66 106 100 106 C134 106 166 146 164 226 C164 244 36 244 36 226 Z" fill="#3b82f6" fill-opacity="0.72" stroke="#bfdbfe" stroke-width="2.4"/>' +
      '<path d="M58 134 Q74 118 92 122" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.65"/>' +
      /* 核心星石 */
      '<polygon points="100,148 112,166 100,184 88,166" fill="#fde047" opacity="0.68"/>' +
      /* 大眼睛 */
      '<ellipse cx="80" cy="184" rx="8" ry="10" fill="#0f172a"/><circle cx="82" cy="180" r="3" fill="#fff"/>' +
      '<ellipse cx="120" cy="184" rx="8" ry="10" fill="#0f172a"/><circle cx="122" cy="180" r="3" fill="#fff"/>' +
      '<path d="M92 198 Q100 205 108 198" fill="none" stroke="#e0f2fe" stroke-width="2.2" stroke-linecap="round"/>',
  });

  const mon_golem = frame({
    id: 'golem', bg1: '#231b35', bg2: '#382a52', bg3: '#100c1c',
    accent: '#fbbf24', accent2: '#a78bfa',
    body:
      /* 岩石双肩与核心 */
      '<polygon points="34,166 64,128 84,158 70,224 40,214" fill="#475569" stroke="#94a3b8" stroke-width="2"/>' +
      '<polygon points="166,166 136,128 116,158 130,224 160,214" fill="#475569" stroke="#94a3b8" stroke-width="2"/>' +
      '<polygon points="64,118 100,96 136,118 128,236 100,256 72,236" fill="#334155" stroke="#cbd5e1" stroke-width="2.2"/>' +
      /* 发光符文阵 */
      '<polygon points="100,166 118,194 100,222 82,194" fill="#f59e0b" fill-opacity="0.35" stroke="#fde047" stroke-width="2"/>' +
      '<circle cx="100" cy="194" r="7" fill="#fef08a"/>' +
      /* 头部独眼/双眼符文 */
      '<rect x="74" y="124" width="52" height="20" rx="6" fill="#0f172a" stroke="#fbbf24" stroke-width="1.6"/>' +
      '<circle cx="88" cy="134" r="4.5" fill="#fde047"/><circle cx="112" cy="134" r="4.5" fill="#fde047"/>',
  });

  const sr_mon_drake = frame({
    id: 'drake', bg1: '#3b0e26', bg2: '#6b143b', bg3: '#160612',
    accent: '#ff5f87', accent2: '#ffd166',
    body:
      /* 展开的晶体龙翼 */
      '<path d="M96 164 L22 92 L38 156 L28 194 L82 188 Z" fill="#9d174d" stroke="#fda4af" stroke-width="1.8"/>' +
      '<path d="M104 164 L178 92 L162 156 L172 194 L118 188 Z" fill="#9d174d" stroke="#fda4af" stroke-width="1.8"/>' +
      /* 龙身与胸甲 */
      '<ellipse cx="100" cy="208" rx="34" ry="44" fill="#be123c" stroke="#fecdd3" stroke-width="1.8"/>' +
      '<path d="M84 182 L116 182 L108 242 L92 242 Z" fill="#fde68a" opacity="0.85"/>' +
      /* 龙角与龙头 */
      '<polygon points="74,104 54,60 88,92" fill="#ffd166" stroke="#fff" stroke-width="1.4"/>' +
      '<polygon points="126,104 146,60 112,92" fill="#ffd166" stroke="#fff" stroke-width="1.4"/>' +
      '<polygon points="100,90 134,122 122,164 78,164 66,122" fill="#e11d48" stroke="#fecdd3" stroke-width="2"/>' +
      '<polygon points="80,126 94,132 82,138" fill="#fef08a"/>' +
      '<polygon points="120,126 106,132 118,138" fill="#fef08a"/>' +
      '<path d="M88 150 L100 144 L112 150" fill="none" stroke="#fff" stroke-width="2"/>',
  });

  const ssr_mon_aster = frame({
    id: 'aster', bg1: '#18103a', bg2: '#311a6e', bg3: '#09061a',
    accent: '#7df9ff', accent2: '#ffd166',
    body:
      /* 穹顶星环与肩甲巨晶 */
      '<ellipse cx="100" cy="116" rx="74" ry="20" fill="none" stroke="#ffd166" stroke-width="2.4" stroke-dasharray="10 6"/>' +
      '<polygon points="30,152 60,98 86,144 64,226 32,202" fill="#3b0764" stroke="#7df9ff" stroke-width="2.2"/>' +
      '<polygon points="170,152 140,98 114,144 136,226 168,202" fill="#3b0764" stroke="#7df9ff" stroke-width="2.2"/>' +
      /* 巨兽核心甲壳 */
      '<polygon points="100,82 142,126 132,248 100,268 68,248 58,126" fill="#1e1b4b" stroke="#ffd166" stroke-width="2.5"/>' +
      '<polygon points="100,152 124,188 100,224 76,188" fill="#7df9ff" fill-opacity="0.3" stroke="#7df9ff" stroke-width="2"/>' +
      '<circle cx="100" cy="188" r="9" fill="#ffffff"/>' +
      /* 星辉犄角与三眼 */
      '<polygon points="74,98 56,48 92,84" fill="#ffd166"/>' +
      '<polygon points="126,98 144,48 108,84" fill="#ffd166"/>' +
      '<circle cx="100" cy="114" r="6" fill="#7df9ff"/>' +
      '<ellipse cx="80" cy="130" rx="6" ry="4" fill="#ffd166"/>' +
      '<ellipse cx="120" cy="130" rx="6" ry="4" fill="#ffd166"/>',
  });

  return {
    r_boy_qiyue,
    r_boy_yuchen,
    sr_boy_linfeng,
    ssr_boy_xuanyang,
    pet_starfox,
    pet_mochi,
    pet_shellturtle,
    sr_pet_kirin,
    mon_slime,
    mon_golem,
    sr_mon_drake,
    ssr_mon_aster,
  };
})();
