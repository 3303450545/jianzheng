/* ===========================================================
   story.js —— 《救命，我被征兵了》Demo 切片剧情数据
   -----------------------------------------------------------
   剧本格式（与引擎解耦，和 Godot 版可共用同一份数据）：
     文字标记   {{name}}  → 替换为玩家输入的名字
               + 文字 +  → 金色（帝皇的灵能传讯）。两端的 + 会原样显示在界面上
     等待点击   { nar:"…" }  叙事框（屏幕下半部分）
               { dlg:"…" }  对话框（屏幕中央）
     状态       { narHide:1 } { dlgHide:1 } { spriteHide:1 }
               { black:"on" | "off", fade:毫秒 }
               { bg:"资源路径", fade:毫秒 }
               { sprite:"资源路径", at:"center"|"right", anim:"fade"|"pop"|"none" }
               { shake:"stage"|"figure", dur:毫秒 }   震动；dur 省略则是一下
     流程       { wait:毫秒 }              阻塞等待
               { click:1 }               只等一次点击，不做其他事
               { later:{ ms:毫秒, ops:[…] } }  不阻塞，到点执行
               { choices:[ { text:"…", do:[…] } ] }  竖排三选一
               { input:{ max:9 } }        输入名字
               { set:{ 变量:"值" } }       写入变量
               { goto:"场景名" }           跳转场景（支持 {{变量}}）
               { end:"未完待续" }          结束画面
   =========================================================== */

const STORY = {

  start: "prologue",

  scenes: {

    /* ================= 开篇 ================= */
    prologue: [

      // 一片黑色（没有背景图的黑色舞台，而不是盖住立绘的黑幕）
      { black: "off", fade: 0 },

      // 点击屏幕任意位置
      { click: 1 },

      { nar: "一片漆黑" },

      // 叙事框上方出现对话框
      { dlg: "......" },

      { dlgHide: 1 }, { narHide: 1 },
      { dlg: "这是哪里.....?" },
      { dlgHide: 1 },

      // 帝皇出现在屏幕中（ep2：带光效的形态），画面震动一秒
      { sprite: "assets/figure/ep2.png", at: "center", anim: "fade" },
      { shake: "stage", dur: 1000 },
      { wait: 1000 },
      { dlg: "闪闪发光的....巨人？" },
      { dlgHide: 1 },

      // 脑内的声音（金色）
      { nar: "出现在脑内的声音：+啊，抱歉抱歉，功率开太大了+" },
      { dlg: "什....?" },

      // 立绘震动：ep2 → ep3，两秒后 ep3 → ep1
      { narHide: 1 }, { dlgHide: 1 },
      { sprite: "assets/figure/ep3.png", at: "center", anim: "none" },
      { shake: "figure" },
      { wait: 2000 },
      { sprite: "assets/figure/ep1.png", at: "center", anim: "none" },

      { nar: "脑内的声音：+你叫什么名字？+" },

      // 输入名字，点下方确认
      { input: { max: 9 } },

      // 立绘 ep1 → ep3、震动，两秒后回 ep1（与问候同时发生）
      { sprite: "assets/figure/ep3.png", at: "center", anim: "none" },
      { shake: "figure" },
      { later: { ms: 2000, ops: [
        { sprite: "assets/figure/ep1.png", at: "center", anim: "none" }
      ] } },
      { nar: "+你好，{{name}}，很高兴认识你。+" },

      { dlg: "......你好？你是帝——" },
      { dlgHide: 1 },

      { nar: "+不废话了，我问你一些问题吧，请根据你的想法回答。+" },
      { dlg: "...好的？" },
      { dlgHide: 1 },

      { nar: "+你觉得我是人还是神？+" },

      // 竖排三个对话框
      { choices: [
        { text: "人...？巨大的，可怜的人。", do: [
            { sprite: "assets/figure/ep3.png", at: "center", anim: "none" },
            { shake: "figure" },
            { wait: 1000 },
            { sprite: "assets/figure/ep1.png", at: "center", anim: "none" }
        ] },
        { text: "....人类帝国的神，大概。" },
        { text: ".....我不知道。" }
      ] },

      { nar: "+你喜欢文书工作吗？+" },

      { choices: [
        { text: "...如果你需要我做的话。",   do: [ { set: { branch: "main1" } } ] },
        { text: "不，实际上很讨厌....",     do: [ { set: { branch: "main2" } } ] },
        { text: "算不上喜欢或者讨厌吧",     do: [ { set: { branch: "main3" } } ] }
      ] },

      // 立绘 ep1 → ep3
      { sprite: "assets/figure/ep3.png", at: "center", anim: "none" },
      { nar: "+好的，那我想好了。+" },
      { dlg: "什么——？" },
      { dlgHide: 1 }, { narHide: 1 },

      // 黑屏，两秒后叙事框
      { black: "on", fade: 700 },
      { wait: 2000 },
      { nar: "我是不是被征兵了....？" },
      { narHide: 1 },

      // 进入主线
      { goto: "{{branch}}" }
    ],

    /* ================= 主线一：极限战士 ================= */
    main1: [
      { narHide: 1 }, { dlgHide: 1 }, { spriteHide: 1 },
      { black: "on", fade: 0 },

      // 黑屏中出现对话框
      { dlg: "睁眼" },
      { dlgHide: 1 },

      // 背景切换，一秒后出现对话框
      { bg: "assets/background/ship_corridor.jpg", fade: 0 },
      { black: "off", fade: 1000 },
      { wait: 1000 },
      { dlg: "一个陌生的走廊。" },
      { dlgHide: 1 },

      // 画面震动，偏右侧出现角色
      { shake: "stage" },
      { sprite: "assets/figure/u1.jpg", at: "right", anim: "pop" },
      { nar: "陌生的极限战士：{{name}}兄弟，你在这做什么？" },

      { wait: 1000 },
      { dlg: "我不知道。" },
      { dlgHide: 1 },

      // 黑屏，未完待续
      { black: "on", fade: 900 },
      { end: "未完待续" }
    ],

    /* ================= 主线二：午夜领主 ================= */
    main2: [
      { narHide: 1 }, { dlgHide: 1 }, { spriteHide: 1 },
      { black: "on", fade: 0 },

      { dlg: "睁眼" },
      { dlgHide: 1 },

      { bg: "assets/background/bloody_corridor.jpg", fade: 0 },
      { black: "off", fade: 1000 },
      { wait: 1000 },
      { dlg: ".......一个血腥的走廊。" },
      { dlgHide: 1 },

      { shake: "stage" },
      { sprite: "assets/figure/nl1.jpg", at: "right", anim: "pop" },
      { nar: "陌生的午夜领主：{{name}}，你停在这里做什么？" },

      { wait: 1000 },
      { dlg: "什么？" },
      { dlgHide: 1 },

      { black: "on", fade: 900 },
      { end: "未完待续" }
    ],

    /* ================= 主线三：暗黑天使 ================= */
    main3: [
      { narHide: 1 }, { dlgHide: 1 }, { spriteHide: 1 },
      { black: "on", fade: 0 },

      { dlg: "睁眼" },
      { dlgHide: 1 },

      { bg: "assets/background/church.jpg", fade: 0 },
      { black: "off", fade: 1000 },
      { wait: 1000 },
      { dlg: "一个华丽的....教堂？" },
      { dlgHide: 1 },

      { shake: "stage" },
      { sprite: "assets/figure/da1.jpg", at: "right", anim: "pop" },
      { nar: "陌生的暗黑天使：你走神了，{{name}}兄弟。" },

      { wait: 1000 },
      { dlg: "什么？" },
      { dlgHide: 1 },

      { black: "on", fade: 900 },
      { end: "未完待续" }
    ]
  }
};
