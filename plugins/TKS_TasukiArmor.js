/*:
 * @target MZ
 * @plugindesc きあいのタスキのような防具を追加
 * @author char1o
 *
 *
 * @help TKS_TasukiArmor.js
 * 防具のメモ欄に <Durable:X> と書いた場合、その防具を装備中のアクターがダメージで HPが 0以下になる直前に、X％の確率で HP が 0ではなく 1で踏みとどまる。
 * 例えば <Durable:30> と書くと、30％の確率で「HP 1 で耐える」ことになります。
 * ※ HP がすでに 1の場合は発動しない。
 * ※ 戦闘中のみ発動する。
 * ※ 同じ戦闘中に 1度発動すると、その戦闘では再び発動しない。
 *
 * 【使い方】
 * 1. このファイルをプラグイン管理でONにする。
 * 2. データベースの「防具」のメモ欄に、次のように記述:
 *      <Durable:30>        … 固定で 30％
 *      <Durable:V5>        … 変数 ID:5 の値を％として使用
 *    これで、その防具を装備しているアクターは「HP が 0以下になるとき指定の確率で HP1で耐える」ようになります。
 *
 * 
 * ■注意点
 * ・戦闘中のみ動作（マップ上でのダメージは対象外です）。
 * ・1度の戦闘で 1回しか発動しない。戦闘終了後は再びリセットされる。
 * ・コモンイベントなどを呼ぶわけではなく、純粋に HP のみを 1に置き換えるだけの機能。
 * ・HP がマイナスになるあらゆる場合（スキル、アイテム、スクリプトからのダメージ）で動作するが、直接 setHpで変更する場合は対象外。
 *
 * @param message
 * @text 耐えたときのメッセージ
 * @desc HP1で耐えたときに表示するメッセージ。空欄にすると何も表示しない。
 * @default %1は耐えた！
 *----------------------------------------------------------------------*/
(() => {
    'use strict';

    const parameters = PluginManager.parameters('TKS_TasukiArmor');
    const durableMessage = String(parameters['message'] ?? '%1は耐えた！');

    // ─────────────────────────────────────────────────────────────────────
    // 戦闘開始時に発動済みフラグをリセット
    // ─────────────────────────────────────────────────────────────────────
    const _Game_Battler_onBattleStart = Game_Battler.prototype.onBattleStart;
    Game_Battler.prototype.onBattleStart = function(advantageous) {
        _Game_Battler_onBattleStart.call(this, advantageous);
        this._durableTriggered = false;
    };

    // ─────────────────────────────────────────────────────────────────────
    // Game_Battler.prototype.gainHp
    // ─────────────────────────────────────────────────────────────────────
    const _Game_Battler_gainHp = Game_Battler.prototype.gainHp;
    Game_Battler.prototype.gainHp = function(value) {
        // ダメージ（value < 0）かつアクターかつ戦闘中のみ判定
        if (value < 0 && this.isActor() && $gameParty.inBattle()) {
            // 現在の HP とダメージ量から「適用後 HP」を計算
            const currentHp = this.hp;
            const predictedHp = currentHp + value;

            // HP がすでに 1 の場合は発動しない
            if (currentHp <= 1) {
                _Game_Battler_gainHp.call(this, value);
                return;
            }

            // 同じ戦闘で既に発動済みなら判定しない
            if (this._durableTriggered) {
                _Game_Battler_gainHp.call(this, value);
                return;
            }

            // 適用後に HP ≤ 0 になる場合だけ判定を行う
            if (predictedHp <= 0) {
                // 装備中の防具（Armor）の中から <Durable:X> または <Durable:VN> を探し、最大値を取得
                let maxDurable = 0;
                this.equips().forEach(equip => {
                    if (!equip) return;
                    if (!DataManager.isArmor(equip)) return;
                    if (!equip.meta || !equip.meta.Durable) return;

                    const rawValue = String(equip.meta.Durable).trim();
                    let parsed = 0;

                    if (/^[Vv]\d+$/.test(rawValue)) {
                        const varId = Number(rawValue.slice(1));
                        parsed = Number($gameVariables.value(varId));
                    } else {
                        parsed = Number(rawValue);
                    }

                    if (!Number.isFinite(parsed)) parsed = 0;
                    parsed = Math.max(0, Math.min(100, parsed));

                    if (parsed > maxDurable) {
                        maxDurable = parsed;
                    }
                });

                // X（maxDurable）が 1 以上であれば乱数判定
                if (maxDurable > 0) {
                    const roll = Math.random() * 100;
                    if (roll < maxDurable) {
                        // "踏みとどまる" 成功 → ダメージ量を調整して HP が 1 になるようにする
                        value = -(currentHp - 1);
                        // 戦闘中に 1 度だけ発動するフラグを立てる
                        this._durableTriggered = true;
                        // メッセージが設定されている場合は表示
                        if (durableMessage) {
                            const text = durableMessage.replace('%1', this.name());
                            $gameMessage.newPage();
                            $gameMessage.add(text);
                        }
                    }
                }
            }
        }

        _Game_Battler_gainHp.call(this, value);
    };
})();
