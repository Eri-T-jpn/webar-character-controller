/**
 * キャラクターの移動と操作を管理するコンポーネント
 */
const characterMoveComponent = {
  init() {
    // ジョイスティック操作のためのタッチ座標管理
    this.handleTouch = (e) => {
      this.positionRaw = e.detail.positionRaw
      this.startPositionRaw = this.startPositionRaw || this.positionRaw
    }

    this.clearTouch = () => {
      this.startPositionRaw = null
    }

    // A-Frameのカスタムイベント（指一本の操作）をリッスン
    window.addEventListener('onefingerstart', this.handleTouch)
    window.addEventListener('onefingermove', this.handleTouch)
    window.addEventListener('onefingerend', this.clearTouch)

    // --- UI要素（ジョイスティック）の動的生成 ---
    const overlay = document.getElementById('overlay')
    this.joystickParent = document.createElement('div')
    this.joystickParent.classList.add('joystick-container', 'absolute-fill', 'shadowed')

    this.joystickPosition = document.createElement('div')
    this.joystickPosition.classList.add('joystick', 'position')
    this.joystickParent.appendChild(this.joystickPosition)

    this.joystickOrigin = document.createElement('div')
    this.joystickOrigin.classList.add('joystick', 'origin')
    this.joystickParent.appendChild(this.joystickOrigin)

    overlay.appendChild(this.joystickParent)

    // カメラ要素を取得（移動方向の計算に使用）
    this.camera = document.getElementById('camera')

    // --- 【独自実装】ダブルタップ判定ロジック ---
    let lastTap = 0
    window.addEventListener('touchend', (e) => {
      const now = Date.now()
      // 前回のタップから1000ms（1秒）以内のタップをダブルタップとみなす
      // 物理的な座標の完全一致が難しいため、時間軸での判定を採用
      if (now - lastTap < 1000) {
        this.triggerJump()
      }
      lastTap = now
    })
  },

  /**
   * ジャンプアクションの実行
   */
  triggerJump() {
    const {el} = this
    if (this.isJumping) return // 二重ジャンプ防止

    this.isJumping = true
    this.yVel = 0.2 // 上方への初速

    // モデルのアニメーションを「ジャンプ」に切り替え
    el.setAttribute('animation-mixer', {
      clip: 'jump',
      loop: 'once',
      crossFadeDuration: 0.2,
    })

    // body.htmlで定義した効果音（soundコンポーネント）を再生
    el.emit('play-jump-sound')

    // アニメーション終了後に状態をリセットするタイマー
    setTimeout(() => {
      this.isJumping = false
    }, 1000)
  },

  /**
   * 毎フレームの更新処理（移動計算）
   */
  tick(time, timeDelta) {
    // ジャンプ中の垂直方向の物理シミュレーション（簡易重力）
    if (this.isJumping) {
      this.el.object3D.position.y += this.yVel
      this.yVel -= 0.01 // 重力加速度
      if (this.el.object3D.position.y <= 0) {
        this.el.object3D.position.y = 0
      }
    }

    if (this.startPositionRaw && this.positionRaw) {
      // ジョイスティックの入力値を計算
      const moveX = this.startPositionRaw.x - this.positionRaw.x
      const moveY = this.startPositionRaw.y - this.positionRaw.y
      
      const side = -moveX
      const forward = moveY

      // UIの表示更新
      this.joystickParent.classList.add('visible')
      this.joystickOrigin.style.left = `${this.startPositionRaw.x * 100}%`
      this.joystickOrigin.style.top = `${this.startPositionRaw.y * 100}%`
      this.joystickPosition.style.left = `${this.positionRaw.x * 100}%`
      this.joystickPosition.style.top = `${this.positionRaw.y * 100}%`

      // --- カメラの向きに同期した移動計算 ---
      // 1. カメラの現在のY軸回転を取得
      const camY = this.camera.object3D.rotation.y
      // 2. ジョイスティックの入力角度を算出
      let joystickRot = Math.atan2(forward, side)
      // 3. 入力角度からカメラの回転分を引き、進行方向を補正
      joystickRot -= camY

      const speed = 0.0025

      // 4. 補正後の角度を用いてX軸・Z軸の移動量を決定
      this.el.object3D.position.z -= speed * Math.sin(joystickRot) * timeDelta
      this.el.object3D.position.x -= speed * Math.cos(joystickRot) * timeDelta

      // キャラクターの向きを入力方向に合わせる
      this.el.object3D.rotation.y = -joystickRot - Math.PI / 2

      // 移動用のアニメーションを再生
      this.el.setAttribute('animation-mixer', {
        clip: 'idlewalk',
        loop: 'repeat',
        crossFadeDuration: 0.4,
      })
    } else {
      // 入力がない時は待機アニメーションを表示
      this.el.setAttribute('animation-mixer', {
        clip: 'happy',
        loop: 'repeat',
        crossFadeDuration: 0.4,
      })
      this.joystickParent.classList.remove('visible')
    }
  },

  /**
   * コンポーネント削除時のクリーンアップ
   */
  remove() {
    window.removeEventListener('onefingerstart', this.handleTouch)
    window.removeEventListener('onefingermove', this.handleTouch)
    window.removeEventListener('onefingerend', this.clearTouch)
    this.joystickParent.parentNode.removeChild(this.joystickParent)
  },
}

/**
 * キャラクターの位置をカメラ正面にリセットするコンポーネント
 */
const characterRecenterComponent = {
  init() {
    const recenterBtn = document.getElementById('recenterBtn')
    recenterBtn.addEventListener('click', () => {
      recenterBtn.classList.add('pulse-once')
      setTimeout(() => recenterBtn.classList.remove('pulse-once'), 500)

      // カメラの現在位置を取得
      const cameraPos = document.getElementById('camera').object3D.position
      // キャラクターをカメラの少し前方に配置し直す
      this.el.object3D.position.set(cameraPos.x, 0, cameraPos.z - 2)
    })
  },
}

export {characterMoveComponent, characterRecenterComponent}
