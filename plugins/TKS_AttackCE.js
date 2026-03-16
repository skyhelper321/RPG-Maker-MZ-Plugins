/*:
 * @target MZ
 * @plugindesc 武器・防具装備時に通常攻撃でコモンイベントを実行する機能を追加する
 * @author char1o
 *
 * @help TKS_AttackCE.js
 * 
 * 武器・防具装備時に通常攻撃でコモンイベントを実行する機能を追加する
 * 武器・防具のメモ欄に <AttackCE:X> を設定すると、通常攻撃時にID:X のコモンイベントをバトル中に実行する
 *   <AttackCE:X>
 *   装備した武器または防具に記載すると、当該アクターが通常攻撃を行ったタイミングで
 *   データベースのID:X のコモンイベントが実行される。
 *
 * 【使い方】
 * 1. このファイルをプラグイン管理でONにする。
 *
 * 2. 武器や防具のメモ欄に以下のように記載
 *     <AttackCE:5>
 *    たとえば X=5 の場合、ID＝5 のコモンイベントが通常攻撃時に呼び出される。
 *
 * 3. 実行されるコモンイベント（ID:5 の中身）で変数操作やスイッチ付与、
 *    状態付与、メッセージ表示などを設定できる。
 *
 * ※ 注意点
 *   コモンイベント内でマップ転移など「戦闘外になる処理」はエラーや意図しない挙動を招く可能性がある。
 *   複数の装備（武器・防具）に `<AttackCE:…>` が設定されている場合は、
 *   装備ごとに順番にコモンイベントが再生される。あまり大量に並べると挙動が重くなるので注意い。
 *------------------------------------------------------------------------*/
(() => {
    'use strict';

    const _Game_Action_apply = Game_Action.prototype.apply;
    Game_Action.prototype.apply = function(target) {
        // ① まず、元々の通常攻撃／スキルの適用処理を実行
        _Game_Action_apply.call(this, target);

        // ② このアクションが「通常攻撃」であるかをチェック
        if (this.isAttack()) {
            const subject = this.subject();
            // 敵やオブジェクトではなく、アクターのみを対象にする
            if (subject.isActor && subject.isActor()) {
                // equip 配列には [武器, 防具1, 防具2, …] が入ってくる（装備していないスロットは null）
                const equips = subject.equips();
                equips.forEach(equip => {
                    if (!equip) return;                           // 装備がないスロットは無視
                    if (!equip.meta || !equip.meta.AttackCE) return;    // メモ欄にタグがなければ無視

                    // メモ欄から数値に変換
                    const commonEventId = Number(equip.meta.AttackCE);
                    if (!Number.isInteger(commonEventId)) return; // 数字にできなければ無視
                    if (!$dataCommonEvents[commonEventId]) return; // コモンイベントが存在しないなら無視

                    // コモンイベントをキューに予約
                    $gameTemp.reserveCommonEvent(commonEventId);
                });
            }
        }
    };
})();
