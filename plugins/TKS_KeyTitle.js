/*:
 * @target MZ
 * @plugindesc タイトルで特定の矢印キー入力時にBGM切替・SE再生・スイッチON
 * @author char1o
 *
 * @help TKS_KeyTitle.js
 * タイトル画面で特定の矢印キーを入力すると、指定したスイッチがONになる。
 * ※コ〇ミコマンドを再現したくて作成したもの。
 *
 * ■ パラメータに各コマンドを登録する。
 *   - 入力キー： U=↑ D=↓ L=← R=→（例：UUDDLRLR）
 *   - タイトル画面のBGMを変更する場合：「BGMを変更」をONにしてBGMを設定
 *   - SEを鳴らす場合：「SEを鳴らす」をONにしてSEを設定
 *   - タイトル滞在中BGMを保持： 他プラグインがBGMを上書きする場合の対策
 *   - オンにするスイッチ：入力成功後にONになるスイッチ（セーブデータに
 *     依存せずグローバルに保存され、どのセーブでもロード後に反映される）
 *
 *
 * ■ プラグインコマンド
 *   グローバルスイッチをオフ:
 *     指定したスイッチIDがグローバルスイッチとして登録されている場合、
 *     グローバル保存からも削除し、ゲーム内スイッチもオフにする。
 *     グローバルスイッチ以外のスイッチを指定した場合は何もしない。
 * 
 * @param HookMode
 * @text フック方式（基本変更しない、エラーが出た場合に変更する）
 * @type select
 * @option SceneTitleUpdate（高速） @value SceneTitleUpdate
 * @option GlobalUpdate（推奨） @value GlobalUpdate
 * @default GlobalUpdate
 *
 * @param AcceptWasd
 * @text WASDを矢印キーとして受け付ける
 * @type boolean
 * @on 受け付ける
 * @off 受け付けない
 * @default true
 *
 * @param Commands
 * @text コマンドリスト
 * @type struct<Command>[]
 * @default []
 *
 * @command clearGlobalSwitch
 * @text グローバルスイッチをオフ
 * @desc 指定したスイッチがグローバルスイッチとして登録されている場合、グローバル保存からも削除しスイッチをオフにします。
 *
 * @arg switchId
 * @text スイッチ
 * @desc オフにするスイッチ（グローバルスイッチとして登録されていない場合は変更しない）
 * @type switch
 * @default 0
 */

/*~struct~Command:
 * @param sequence
 * @text 入力シーケンス
 * @desc U=↑ D=↓ L=← R=→（大文字のみ）。例: UUDDLRLR
 * @type string
 * @default UUDDLRLR
 *
 * @param replaceBgm
 * @text コマンド入力でBGMを変更するか
 * @type boolean
 * @on 変更する
 * @off 変更しない
 * @default true
 *
 * @param bgm
 * @text 変更BGM
 * @desc replaceBgmがONのときのBGM設定
 * @type struct<BGM>
 * @default {"name":"","volume":"90","pitch":"100","pan":"0","pos":"0"}
 *
 * @param holdBgm
 * @text タイトル滞在中BGMを保持
 * @desc 他プラグインがBGMを上書きする場合の対策。「BGMを差し替える」がONのときのみ有効。
 * @type boolean
 * @on 保持する
 * @off 保持しない
 * @default false
 *
 * @param playSe
 * @text コマンド入力でSEを鳴らすか
 * @type boolean
 * @on 鳴らす
 * @off 鳴らさない
 * @default true
 *
 * @param se
 * @text 成功SE
 * @desc playSeがONのときに使用
 * @type struct<SE>
 * @default {"name":"Decision1","volume":"90","pitch":"100","pan":"0"}
 *
 * @param switchId
 * @text オンにするスイッチ
 * @desc 入力成功後にONになるスイッチ。セーブデータに依存せずグローバルに保存されます。0=使用しない
 * @type switch
 * @default 0
 */

/*~struct~BGM:
 * @param name
 * @text ファイル名（/audio/bgm）
 * @default
 * @param volume
 * @text 音量
 * @type number
 * @min 0
 * @max 100
 * @default 90
 * @param pitch
 * @text ピッチ
 * @type number
 * @min 50
 * @max 150
 * @default 100
 * @param pan
 * @text 位相
 * @type number
 * @min -100
 * @max 100
 * @default 0
 * @param pos
 * @text 再生位置（秒）
 * @type number
 * @min 0
 * @default 0
 */

/*~struct~SE:
 * @param name
 * @text ファイル名（/audio/se）
 * @default
 * @param volume
 * @text 音量
 * @type number
 * @min 0
 * @max 100
 * @default 90
 * @param pitch
 * @text ピッチ
 * @type number
 * @min 50
 * @max 150
 * @default 100
 * @param pan
 * @text 位相
 * @type number
 * @min -100
 * @max 100
 * @default 0
 */

;(() => {
  "use strict";

  // ─────────────────────────────────────────────────────────────────────
  // パラメータ読み込み
  // ─────────────────────────────────────────────────────────────────────
  const script = document.currentScript;
  const pluginName =
    (script && (script.src.match(/([^/]+)\.js$/)?.[1] || script.getAttribute("data-name"))) ||
    "TKS_KeyTitle";

  const params = PluginManager.parameters(pluginName);
  const hookMode  = String(params.HookMode || "GlobalUpdate");
  const acceptWasd = params.AcceptWasd === "true";

  function parseOr(json, fallback) {
    try { return JSON.parse(json ?? ""); } catch { return fallback; }
  }

  // Commands 配列をパース
  const rawCommands = parseOr(params.Commands, []);
  const commands = rawCommands.map(raw => {
    const c = parseOr(raw, {});
    return {
      sequence : String(c.sequence || "UUDDLRLR").toUpperCase().replace(/[^UDLR]/g, ""),
      replaceBgm: c.replaceBgm === "true",
      bgm      : parseOr(c.bgm, { name: "", volume: 90, pitch: 100, pan: 0, pos: 0 }),
      holdBgm  : c.holdBgm === "true",
      playSe   : c.playSe === "true",
      se       : parseOr(c.se, { name: "Decision1", volume: 90, pitch: 100, pan: 0 }),
      switchId : Number(c.switchId || 0),
    };
  });

  // バッファの最大長（全シーケンス中の最長）
  const maxSeqLen = commands.reduce((m, c) => Math.max(m, c.sequence.length), 8);

  // ─────────────────────────────────────────────────────────────────────
  // BGM / SE ビルダ
  // ─────────────────────────────────────────────────────────────────────
  function buildBgm(p) {
    return {
      name  : String(p.name   || ""),
      volume: Number(p.volume ?? 90),
      pitch : Number(p.pitch  ?? 100),
      pan   : Number(p.pan    ?? 0),
      pos   : Number(p.pos    ?? 0),
    };
  }

  function buildSe(p) {
    return {
      name  : String(p.name   || ""),
      volume: Number(p.volume ?? 90),
      pitch : Number(p.pitch  ?? 100),
      pan   : Number(p.pan    ?? 0),
    };
  }

  // ─────────────────────────────────────────────────────────────────────
  // グローバルスイッチ管理（ConfigManager 経由でセーブデータ非依存に保存）
  // ─────────────────────────────────────────────────────────────────────
  const GLOBAL_SWITCH_KEY = "tksKeySwitches";

  const _ConfigManager_makeData = ConfigManager.makeData;
  ConfigManager.makeData = function() {
    const config = _ConfigManager_makeData.call(this);
    config[GLOBAL_SWITCH_KEY] = this[GLOBAL_SWITCH_KEY] || {};
    return config;
  };

  const _ConfigManager_applyData = ConfigManager.applyData;
  ConfigManager.applyData = function(config) {
    _ConfigManager_applyData.call(this, config);
    this[GLOBAL_SWITCH_KEY] = config[GLOBAL_SWITCH_KEY] || {};
  };

  // グローバルスイッチをゲーム内スイッチに反映する
  function applyGlobalSwitches() {
    const stored = ConfigManager[GLOBAL_SWITCH_KEY] || {};
    for (const id in stored) {
      if (stored[id]) $gameSwitches.setValue(Number(id), true);
    }
  }

  // スイッチをオンにしてグローバル保存
  function setGlobalSwitch(switchId) {
    if (!switchId || switchId <= 0) return;
    ConfigManager[GLOBAL_SWITCH_KEY] = ConfigManager[GLOBAL_SWITCH_KEY] || {};
    ConfigManager[GLOBAL_SWITCH_KEY][switchId] = true;
    ConfigManager.save();
    // すでに $gameSwitches が存在する場合は即時反映
    if (typeof $gameSwitches !== "undefined" && $gameSwitches) {
      $gameSwitches.setValue(switchId, true);
    }
  }

  // グローバルスイッチをオフにしてグローバル保存から削除
  function clearGlobalSwitch(switchId) {
    if (!switchId || switchId <= 0) return;
    const stored = ConfigManager[GLOBAL_SWITCH_KEY];
    // グローバルスイッチとして登録されていない場合は何もしない
    if (!stored || !stored[switchId]) return;
    delete stored[switchId];
    ConfigManager.save();
    if (typeof $gameSwitches !== "undefined" && $gameSwitches) {
      $gameSwitches.setValue(switchId, false);
    }
  }

  // プラグインコマンド登録
  PluginManager.registerCommand(pluginName, "clearGlobalSwitch", args => {
    clearGlobalSwitch(Number(args.switchId || 0));
  });

  // 新規ゲーム・ロード後にグローバルスイッチを反映
  const _DataManager_setupNewGame = DataManager.setupNewGame;
  DataManager.setupNewGame = function() {
    _DataManager_setupNewGame.call(this);
    applyGlobalSwitches();
  };

  const _DataManager_extractSaveContents = DataManager.extractSaveContents;
  DataManager.extractSaveContents = function(contents) {
    _DataManager_extractSaveContents.call(this, contents);
    applyGlobalSwitches();
  };

  // ─────────────────────────────────────────────────────────────────────
  // WASDキーマッピング
  // ─────────────────────────────────────────────────────────────────────
  function ensureWasdMapper() {
    if (!acceptWasd) return;
    const map = Input.keyMapper;
    map[87] = map[87] || "up";    // W
    map[83] = map[83] || "down";  // S
    map[65] = map[65] || "left";  // A
    map[68] = map[68] || "right"; // D
  }

  // ─────────────────────────────────────────────────────────────────────
  // コアロジック
  // ─────────────────────────────────────────────────────────────────────
  const K = {
    onTitleCreate(scene) {
      scene._k_buf        = "";
      scene._k_triggered  = new Array(commands.length).fill(false);
      scene._k_dir        = { up: "U", down: "D", left: "L", right: "R" };
    },

    tick(scene) {
      if (!(scene instanceof Scene_Title)) return;

      // 方向入力をバッファに積む
      for (const dir of ["up", "down", "left", "right"]) {
        if (Input.isTriggered(dir)) {
          scene._k_buf += scene._k_dir[dir];
          if (scene._k_buf.length > maxSeqLen) {
            scene._k_buf = scene._k_buf.slice(-maxSeqLen);
          }
        }
      }

      // 各コマンドをチェック
      commands.forEach((cmd, i) => {
        // 発動済みの場合は保持モードのみ
        if (scene._k_triggered[i]) {
          if (cmd.replaceBgm && cmd.holdBgm) {
            const want = buildBgm(cmd.bgm);
            if (want.name && (AudioManager._currentBgm || {}).name !== want.name) {
              AudioManager.playBgm(want);
            }
          }
          return;
        }

        if (!cmd.sequence || !scene._k_buf.endsWith(cmd.sequence)) return;

        // ── 発動 ──
        scene._k_triggered[i] = true;
        scene._k_buf = "";

        if (cmd.replaceBgm) {
          const bgm = buildBgm(cmd.bgm);
          if (bgm.name) AudioManager.playBgm(bgm);
        }

        if (cmd.playSe) {
          const se = buildSe(cmd.se);
          if (se.name) AudioManager.playSe(se);
        }

        if (cmd.switchId > 0) {
          setGlobalSwitch(cmd.switchId);
        }
      });
    },
  };

  // ─────────────────────────────────────────────────────────────────────
  // フック
  // ─────────────────────────────────────────────────────────────────────
  ensureWasdMapper();

  if (hookMode === "SceneTitleUpdate") {
    const _create = Scene_Title.prototype.create;
    Scene_Title.prototype.create = function() {
      _create.call(this);
      K.onTitleCreate(this);
    };
    const _update = Scene_Title.prototype.update;
    Scene_Title.prototype.update = function() {
      _update.call(this);
      K.tick(this);
    };
  } else {
    // GlobalUpdate（推奨）
    const _create = Scene_Title.prototype.create;
    Scene_Title.prototype.create = function() {
      _create.call(this);
      K.onTitleCreate(this);
    };
    const _updateMain = SceneManager.updateMain;
    SceneManager.updateMain = function() {
      _updateMain.call(this);
      const scene = this._scene;
      if (scene instanceof Scene_Title) K.tick(scene);
    };
  }

  // 初期BGMへの復帰は Scene_Title.start -> playTitleMusic() の標準処理に依存。
})();
