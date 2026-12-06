const { AbstractModel } = await import('./svision/js/abstractModel.js?ver='+window.srcVersion);
const { Tool } = await import('./svision/js/tool.js?ver='+window.srcVersion);
const { BorderEntity } = await import('./borderEntity.js?ver='+window.srcVersion);
const { GameAreaEntity } = await import('./gameAreaEntity.js?ver='+window.srcVersion);
const { GameInfoEntity } = await import('./gameInfoEntity.js?ver='+window.srcVersion);
const { PauseGameEntity } = await import('./pauseGameEntity.js?ver='+window.srcVersion);
const { SpriteEntity } = await import('./svision/js/platform/canvas2D/spriteEntity.js?ver='+window.srcVersion);
const { SpriteTool } = await import('./svision/js/spriteTool.js?ver='+window.srcVersion);
const { ZXColor } = await import('./svision/js/platform/canvas2D/zx/zxColor.js?ver='+window.srcVersion);
// begin code

export class CaveModel extends AbstractModel {
  
  constructor(app, caveNumber, demo) {
    super(app);
    this.id = 'CaveModel';

    this.caveNumber = caveNumber;
    this.gameAreaEntity = null;
    this.gameInfoEntity = null;
    this.gameClock = 0;
    this.airSupply = 63;
    this.durationAirSupplySound = false;
    this.undisplayedScore = 0;
    this.demo = demo;
    this.bkAnimation = false;
    this.animationTime = false;
    this.animationType = false;
    this.autorepeatKeys = false;
    this.needDraw = true;
    // R-045: the FPS readout of a developer build
    this.fps = {loops: 0, ticks: 0, messageDraws: 0, loopDraws: 0, since: false, lastCounter: false};

    this.initData = {
      info: [
        0, // counter
        0, // counter2
        0, // counter4
        0, // counter6
        demo,
        false, // crash
        this.app.score,
        0 // light beam touches
      ]
    };
  } // constructor

  init() {
    super.init();

    this.borderEntity.bkColor = ZXColor.black;
    this.desktopEntity.bkColor = ZXColor.black;
    this.gameAreaEntity = new GameAreaEntity(this.desktopEntity, 0, 0, 32*8, 16*8, this.caveNumber, this.initData, this.demo);
    this.desktopEntity.addEntity(this.gameAreaEntity);
    this.gameInfoEntity = new GameInfoEntity(this.desktopEntity, 0, 16*8, 32*8, 8*8);
    this.desktopEntity.addEntity(this.gameInfoEntity);

    this.showTouchIcons();

    this.app.stack.flashState = false;
    this.sendEvent(330, {id: 'changeFlashState'});

    if (this.demo) {
      this.sendEvent(0, {id: 'playSound', bus: 'music', sound: 'inGameMelody', options: {caveNumber: this.caveNumber, demo: true}});
    } else {
      this.sendEvent(0, {id: 'playSound', bus: 'music', sound: 'inGameMelody', options: {repeat: true, caveNumber: this.caveNumber, demo: false}});
    }

    var caveId = 'cave'+this.caveNumber.toString().padStart(2, '0');
    this.fetchData(caveId+'.data', {key: caveId, when: 'required'}, {});
  } // init

  shutdown() {
    super.shutdown();
    this.sendWorkerMessage({id: 'reset'});
    this.sendEvent(0, {id: 'stopAllAudioBuses'});
  } // shutdown

  newBorderEntity() {
    return new BorderEntity(true, this.app.controls.touchscreen.supported & !this.demo);
  } // newBorderEntity

  setData(data) {
    data.data.willy = {...this.app.globalData.willy, ...data.data.willy};

    this.gameInfoEntity.caveNameEntity.setText(data.data.name);
    this.app.caveName = data.data.name;
    this.gameClock = (256-Tool.hexToInt(data.data.gameClock))/4;
    this.airSupply = Tool.hexToInt(data.data.airSupply);
    this.borderEntity.bkColor = ZXColor.attrColor(Tool.hexToInt(data.data.borderColor), 7, 1);
    for (var l = 0; l < 16; l++) {
      this.gameInfoEntity.liveEntities[l].setGraphicsData(data.data.willy);
    }
    this.app.inputEventsManager.sendEventsActiveKeys('Press');
    SpriteTool.scriptedSprite(this, this.app.appIconSprite);
    super.setData(data.data);
    this.sendWorkerMessage({id: 'init', initData: this.initData});
  } // setData

  handleEvent(event) {
    if (super.handleEvent(event)) {
      return true;
    }

    switch (event.id) {

      case 'blurWindow':
        this.sendWorkerMessage({id: 'pause'});
        this.sendEvent(0, {id: 'pauseAllAudioBuses'});
        this.desktopEntity.addModalEntity(new PauseGameEntity(this.desktopEntity, 52, 40, 153, 85, 'PAUSE GAME', 'GameExitModel'));
        return true;

      case 'continueGame':        
        this.sendWorkerMessage({id: 'continue'});
        this.sendEvent(0, {id: 'continueAllAudioBuses'});
        return true;

      case 'keyPress':
        var key = event.key;
        if (key.length == 1) {
          key = key.toUpperCase();
        }
        
        if (this.demo) {
          switch (key) {
            case 'Mouse1':
            case 'Mouse2':
            case 'Mouse4':
              this.app.inputEventsManager.keysMap[event.key] = this.borderEntity;
              return true;

            case 'Touch':
              this.app.inputEventsManager.touchesMap[event.identifier] = this.borderEntity;
              return true;
          }
          this.app.setModel('MainModel');
          return true;
        }

        switch (key) {
          case 'Escape':
          case 'GamepadExit':
            this.sendWorkerMessage({id: 'pause'});
            this.sendEvent(0, {id: 'pauseAllAudioBuses'});
            this.desktopEntity.addModalEntity(new PauseGameEntity(this.desktopEntity, 52, 40, 153, 85, 'PAUSE GAME', 'GameExitModel'));
            return true;

          case this.app.controls.mouse.right:
            if (this.app.controls.mouse.enable && this.app.inputEventsManager.keysMap[this.app.controls.mouse.right] === false) {
              this.sendWorkerMessage({id: 'controls', action: 'right', value: true});
            }
            return true;

          case 'Touch':
            if (this.borderEntity.leftControlEntity.pointOnEntity(event)) {
              this.app.inputEventsManager.touchesMap[event.identifier] = this.borderEntity.leftControlEntity;
              this.touchStart(event, 'left');
              return true;
            }
            if (this.borderEntity.rightControlEntity.pointOnEntity(event)) {
              this.app.inputEventsManager.touchesMap[event.identifier] = this.borderEntity.rightControlEntity;
              this.touchStart(event, 'right');
              return true;
            }
            break;

          case 'RetryTouch':
            this.sendWorkerMessage({id: 'controls', action: event.action, value: true});
            return true;

          case this.app.controls.keyboard.right:
          case 'GamepadRight':  
            this.sendWorkerMessage({id: 'controls', action: 'right', value: true});
            return true;

          case this.app.controls.mouse.left:
            if (this.app.controls.mouse.enable && this.app.inputEventsManager.keysMap[this.app.controls.mouse.left] === false) {
              this.sendWorkerMessage({id: 'controls', action: 'left', value: true});
            }
            return true;

          case this.app.controls.keyboard.left:
          case 'GamepadLeft':  
            this.sendWorkerMessage({id: 'controls', action: 'left', value: true});
            return true;

          case this.app.controls.mouse.jump:
            if (this.app.controls.mouse.enable && this.app.inputEventsManager.keysMap[this.app.controls.mouse.jump] === false) {
              this.sendWorkerMessage({id: 'controls', action: 'jump', value: true});
              break;
            }
            return true;

          case this.app.controls.keyboard.jump:
          case 'GamepadJump':  
            this.sendWorkerMessage({id: 'controls', action: 'jump', value: true});
            return true;

          case this.app.controls.keyboard.music:
            this.app.muted.music = !this.app.muted.music;
            this.sendEvent(0, {id: 'muteAudioBus', bus: 'music', muted: this.app.muted.music});
            return true;

          case this.app.controls.keyboard.sounds:
            this.app.muted.sounds = !this.app.muted.sounds;
            this.sendEvent(0, {id: 'muteAudioBus', bus: 'sounds', muted: this.app.muted.sounds});
            this.sendEvent(0, {id: 'muteAudioBus', bus: 'extra', muted: this.app.muted.sounds});
            return true;
        }
        break;

      case 'keyRelease':
        var key = event.key;
        if (key.length == 1) {
          key = key.toUpperCase();
        }

        if (this.demo) {
          switch (key) {
            case 'Mouse1':
            case 'Mouse2':
            case 'Mouse4':
              if (this.app.inputEventsManager.keysMap[event.key] === this.borderEntity) {
                this.app.setModel('MainModel');
                return true;
              }
              break;

            case 'Touch':
              if (this.app.inputEventsManager.touchesMap[event.identifier] === this.borderEntity) {
                this.app.setModel('MainModel');
                return true;
              }
              break;
          }
          return true;
        }

        switch (key) {
          case this.app.controls.mouse.right:
            if (this.app.controls.mouse.enable && this.app.inputEventsManager.keysMap[this.app.controls.mouse.right] === false) {
              this.sendWorkerMessage({id: 'controls', action: 'right', value: false});
            }
            return true;

          case 'Touch':
            this.touchEnd(event);
            return true;

          case this.app.controls.keyboard.right:
          case 'GamepadRight':  
            this.sendWorkerMessage({id: 'controls', action: 'right', value: false});
            return true;

          case this.app.controls.mouse.left:
            if (this.app.controls.mouse.enable && this.app.inputEventsManager.keysMap[this.app.controls.mouse.left] === false) {
              this.sendWorkerMessage({id: 'controls', action: 'left', value: false});
            }
            return true;

          case this.app.controls.keyboard.left:
          case 'GamepadLeft':  
            this.sendWorkerMessage({id: 'controls', action: 'left', value: false});
            return true;

          case this.app.controls.mouse.jump:
            if (this.app.controls.mouse.enable && this.app.inputEventsManager.keysMap[this.app.controls.mouse.jump] === false) {
              this.sendWorkerMessage({id: 'controls', action: 'jump', value: false});
            }
            return true;

          case this.app.controls.keyboard.jump:
          case 'GamepadJump':  
            this.sendWorkerMessage({id: 'controls', action: 'jump', value: false});
            return true;
        }
        break;

      case 'keyMove':
        switch (event.key) {
          case 'Touch':
            this.touchMove(event);
            return true;
        }
        break;

      case 'crash':
        if (this.animationTime !== false) {
          return true;
        }
        this.sendWorkerMessage({id: 'reset'});
        if (!this.demo) {
          this.gameAreaEntity.spriteEntities.willy[0].hide = true;
        }
        this.gameAreaEntity.spriteEntities.portal[0].frame = 0;
        this.sendEvent(0, {id: 'stopAllAudioBuses'});
        this.borderEntity.bkColor = ZXColor.color(0);
        this.gameAreaEntity.setMonochromeColors(ZXColor.color(15), ZXColor.color(0));
        this.sendEvent(0, {id: 'playSound', bus: 'sounds', sound: 'crashSound', options: false});
        this.animationTime = this.timer;
        this.animationType = 'crash';
        return true;

      case 'caveDone':
        if (this.animationTime == false) {
          this.sendEvent(0, {id: 'stopAllAudioBuses'});
          this.sendWorkerMessage({id: 'reset'});
          if (!this.demo) {
            this.gameAreaEntity.spriteEntities.willy[0].hide = true;
          }
          this.gameAreaEntity.spriteEntities.portal[0].frame = 0;
          this.app.cavesCompleted++;
          //if (this.app.cavesCompleted < this.app.globalData.cavesCount || this.app.caveNumber < this.app.globalData.cavesCount-1) {
          if (this.app.caveNumber < this.app.globalData.cavesCount-1) {
            this.sendEvent(1, {id: 'animationCaveDone'});
          } else {
            this.sendEvent(1, {id: 'showSwordFish'});
          }
        }
        break;
      
      case 'showSwordFish':
          this.animationTime = this.timer;
          this.animationType = 'swordFish';
          var portal = this.gameAreaEntity.spriteEntities.portal[0];
          portal.hide = true;
          var fishEntity = new SpriteEntity(this.gameAreaEntity, portal.x, portal.y, ZXColor.penAttrColor(Tool.hexToInt(this.app.globalData.escape.fish.attribute)), false, 0, 0);
          this.gameAreaEntity.addEntity(fishEntity);
          fishEntity.setGraphicsData(this.app.globalData.escape.fish);
          this.gameAreaEntity.spriteEntities.swordFish.push(fishEntity);
          var swordEntity = new SpriteEntity(this.gameAreaEntity, portal.x, portal.y+8, ZXColor.penAttrColor(Tool.hexToInt(this.app.globalData.escape.sword.attribute)), false, 0, 0);
          this.gameAreaEntity.addEntity(swordEntity);
          swordEntity.setGraphicsData(this.app.globalData.escape.sword);
          this.gameAreaEntity.spriteEntities.swordFish.push(swordEntity);
          this.sendEvent(0, {id: 'playSound', bus: 'sounds', sound: 'escapeSound', options: false});
        break;

      case 'animationCaveDone':
        this.gameAreaEntity.setMonochromeColors(ZXColor.color(3), ZXColor.color(7));
        this.animationTime = this.timer;
        this.animationType = 'caveDone';
        break;

      case 'animationDemoCaveDone':
        this.sendEvent(0, {id: 'stopAllAudioBuses'});
        this.sendWorkerMessage({id: 'reset'});
        this.gameAreaEntity.setMonochromeColors(ZXColor.color(3), ZXColor.color(7));
        this.animationTime = this.timer;
        this.animationType = 'demoCaveDone';
        break;

      case 'changeRemainingAirSupplyToScore':
        this.animationTime = this.timer;
        this.animationType = 'airSupply';
        var remainingAirSupply = 36+Math.round(this.undisplayedScore/(256/4));
        this.sendEvent(0, {id: 'playSound', bus: 'sounds', sound: 'airSupplySound', options: {remainingAirSupply: remainingAirSupply}});
        break;

      case 'durationAirSupplySound':
        this.durationAirSupplySound = event.data.value;
        break;

      case 'newCave':
        if (this.app.caveNumber < this.app.globalData.cavesCount-1) {
          this.app.caveNumber = this.app.caveNumber+1;
        } else {
          this.app.caveNumber = this.app.globalData.initCave;
        }
        this.app.startCave(false, false, false);
        return true;

      case 'newDemoCave':
        if (this.app.caveNumber < this.app.globalData.cavesCount-1) {
          this.app.caveNumber = this.app.caveNumber+1;
          this.app.startCave(true, false, false);
        } else {
          this.app.setModel('MainModel');
        }
        return true;

      case 'changeFlashState':
        this.app.stack.flashState = !this.app.stack.flashState;
        if (this.animationTime === false) {
          this.sendEvent(330, {id: 'changeFlashState'});
        } else {
          this.app.stack.flashState = false;
        }

    }

    return false;
  } // handleEvent

  /**
   * Ikony do okraje: co která polovina obrazovky dělá (šipky vlevo/vpravo,
   * skok). Která je která, říká volba v SETTINGS (`controls.touchscreen.type`);
   * obrázky jsou `controlsOptions.touchscreen.icons` podle `icon` poloviny.
   */
  showTouchIcons() {
    if (!this.app.controls.touchscreen.supported || !this.borderEntity) {
      return;
    }
    var icons = this.app.controlsOptions.touchscreen.icons;
    this.borderEntity.setGameControlIcons(icons[this.touchHalf('left').icon], icons[this.touchHalf('right').icon]);
  } // showTouchIcons

  /**
   * Co dělá tahle polovina obrazovky (`controlsOptions.touchscreen.halves`):
   * páka, nebo skok, podle volby pro leváky a praváky v SETTINGS.
   * @param {string} side - 'left' nebo 'right'.
   * @returns {Object} {icon, zones}
   */
  touchHalf(side) {
    var ts = this.app.controlsOptions.touchscreen;
    return ts.halves[ts.types[this.app.controls.touchscreen.type][side].half];
  } // touchHalf

  /**
   * Plocha poloviny pod prstem. `rect` je zlomek poloviny, takže se počítá
   * z toho, kde na polovině prst je, ne z pixelů.
   * @param {Object} event - Dotyk (x, y).
   * @param {string} side - 'left' nebo 'right'.
   * @returns {Object|false} Plocha, nebo false.
   */
  touchZone(event, side) {
    var entity = side == 'left' ? this.borderEntity.leftControlEntity : this.borderEntity.rightControlEntity;
    var half = this.touchHalf(side);
    var rx = (event.x-(entity.parentX+entity.x))/Math.max(entity.width, 1);
    var ry = (event.y-(entity.parentY+entity.y))/Math.max(entity.height, 1);
    for (var z = 0; z < half.zones.length; z++) {
      var r = half.zones[z].rect;
      if (rx >= r[0] && rx <= r[0]+r[2] && ry >= r[1] && ry <= r[1]+r[3]) {
        return half.zones[z];
      }
    }
    return false;
  } // touchZone

  touchStart(event, side) {
    var zone = this.touchZone(event, side);
    if (zone === false) {
      return;
    }
    // tlačítko drží akci od chvíle, kdy prst dosedne; páka nedělá nic,
    // dokud se prst nepohne
    var action = zone.type == 'button' ? zone.action : false;
    if (action !== false) {
      this.sendWorkerMessage({id: 'controls', action: action, value: true});
    }
    this.app.inputEventsManager.touchesGameControls[event.identifier] = {center: {x: event.x, y: event.y}, type: zone.type, control: zone.control, action: action, actions: zone.actions || false};
  } // touchStart

  touchEnd(event) {
    if (event.identifier in this.app.inputEventsManager.touchesGameControls) {
      if (this.app.inputEventsManager.touchesGameControls[event.identifier].action !== false) {
        this.sendWorkerMessage({id: 'controls', action: this.app.inputEventsManager.touchesGameControls[event.identifier].action, value: false});
      }
      delete this.app.inputEventsManager.touchesGameControls[event.identifier];
    }
  } // touchEnd

  /**
   * Prst se pohnul. Páka je **relativní**: ujede-li prst od středu víc než
   * `joystickStep`, směr se přepne a střed jde za prstem – směr tedy drží,
   * dokud prst nejede opačně, i když se vrátí, kde dosedl.
   * @param {Object} event - Dotyk.
   */
  touchMove(event) {
    if (event.identifier in this.app.inputEventsManager.touchesGameControls) {
      var touchGameControl = this.app.inputEventsManager.touchesGameControls[event.identifier];
      var action = touchGameControl.action;
      if (touchGameControl.type == 'joystick') {
        var step = this.app.controlsOptions.touchscreen.joystickStep;
        var actions = touchGameControl.actions;
        switch (touchGameControl.control) {
          case 'horizontal':
            if (event.x-touchGameControl.center.x < -step) {
              action = actions.left;
              touchGameControl.center.x = event.x;
            }
            if (event.x-touchGameControl.center.x > step) {
              action = actions.right;
              touchGameControl.center.x = event.x;
            }
            break;
          case 'vertical':
            if (event.y-touchGameControl.center.y < -step) {
              action = actions.up;
              touchGameControl.center.y = event.y;
            }
            if (event.y-touchGameControl.center.y > step) {
              action = actions.down;
              touchGameControl.center.y = event.y;
            }
            break;
        }
        if (touchGameControl.action !== action) {
          if (touchGameControl.action !== false) {
            this.sendWorkerMessage({id: 'controls', action: touchGameControl.action, value: false});
          }
          touchGameControl.action = action;
          this.sendWorkerMessage({id: 'controls', action: touchGameControl.action, value: true});
        }
      }
    }
  } // touchMove

  loopModel(timestamp) {
    super.loopModel(timestamp);
    this.updateFps(timestamp);
    
    if (this.animationTime === false && this.app.lives < 16 && this.app.lastBonusScore+10000 <= this.app.score) {
      this.app.lastBonusScore += 10000;
      this.gameInfoEntity.liveEntities[this.app.lives].hide = false;
      this.app.lives++;
      this.bkAnimation = 7;
    }

    this.timer = timestamp;

    if (this.animationTime != false) {
      var animTime = timestamp-this.animationTime;
      switch (this.animationType) {
        case 'crash':
          var monochromeColor = Math.round(15-animTime/30);
          if (monochromeColor < 8) {
            monochromeColor = 0;
          }
          this.gameAreaEntity.setMonochromeColors(ZXColor.color(monochromeColor), ZXColor.black);
          if (animTime > 240) {
            this.animationTime = false;
            this.animationType = false;
            if (this.app.lives > 0) {
              this.app.lives--;
              this.app.startCave(false, false, false);
            } else {
              this.app.setModel('GameOverModel');
            }
          }
          break;

        case 'swordFish':
          break;

        case 'caveDone':
        case 'demoCaveDone':
          var monochromeAttr = Math.round(59-animTime/8.62);
          if (monochromeAttr < 1) {
            monochromeAttr = 1;
          }
          var penColor = ZXColor.penAttrColor(monochromeAttr);
          var bkColor = ZXColor.bkAttrColor(monochromeAttr);
          this.gameAreaEntity.setMonochromeColors(penColor, bkColor);
          if (animTime > 500) {
            this.borderEntity.bkColor = ZXColor.black;
            if (this.animationType == 'caveDone') {
              this.sendEvent(1, {id: 'changeRemainingAirSupplyToScore'});
            } else {
              this.sendEvent(1, {id: 'newDemoCave'});
            }
            this.animationTime = false;
            this.animationType = false;
          }
          break;

        case 'airSupply':
          var tmpScore = this.app.score-this.undisplayedScore;
          if (this.durationAirSupplySound) {
            tmpScore = Math.round(this.app.score-this.undisplayedScore+this.undisplayedScore*animTime/this.durationAirSupplySound);
            var tmpAirValue = this.app.airValue*(1-animTime/this.durationAirSupplySound);
            this.gameInfoEntity.airEntity.value = tmpAirValue;
          }
          if (tmpScore > this.app.score) {
            tmpScore = this.app.score;
          }
          this.gameInfoEntity.scoreEntity.setText(tmpScore.toString().padStart(6, '0'));
          if (this.durationAirSupplySound && animTime > this.durationAirSupplySound) {
            this.sendEvent(1, {id: 'newCave'});
          }
          break;

      }
    }

    if (this.needDraw) {
      this.fps.loopDraws++;
      this.drawModel();
    }
    this.needDraw = true;
  } // loopModel

  /**
   * The FPS readout of a developer build (R-045), in the border:
   * `loops/ticks/message draws/loop draws FPS`, all a second — passes of the
   * display loop (requestAnimationFrame), ticks of the worker's world (from
   * the counter its message carries), pictures drawn on a worker message
   * and pictures drawn by the loop itself (R-037's fallback).
   * @param {number} timestamp
   */
  updateFps(timestamp) {
    if (!this.borderEntity || !this.borderEntity.fpsEntity) {
      return;
    }
    this.fps.loops++;
    if (this.fps.since === false) {
      this.fps.since = timestamp;
      return;
    }
    var elapsed = timestamp-this.fps.since;
    if (elapsed >= 1000) {
      this.borderEntity.setFps(Math.round(this.fps.loops*1000/elapsed)+'/'+Math.round(this.fps.ticks*1000/elapsed)+'/'+Math.round(this.fps.messageDraws*1000/elapsed)+'/'+Math.round(this.fps.loopDraws*1000/elapsed)+' FPS');
      this.fps.loops = 0;
      this.fps.ticks = 0;
      this.fps.messageDraws = 0;
      this.fps.loopDraws = 0;
      this.fps.since = timestamp;
    }
  } // updateFps

  sendWorkerMessage(event) {
    if (this.app.worker) {
      this.app.worker.postMessage(event);
    }
  } // sendWorkerMessage

  handleWorkerMessage(event) {
    if (this.demo && this.app.audioManager.music == 0 && event.data.gameData.info[0] == 80) {
      this.sendEvent(1, {id: 'newDemoCave'});
    }

    switch (event.data.id) {
      case 'update':
        if (this.bkAnimation !== false) {
          this.gameAreaEntity.bkColor = ZXColor.color(this.bkAnimation);
          if (this.bkAnimation >= 0) {
            this.bkAnimation--;
          } else {
            this.bkAnimation = false;
          }
          if (this.bkAnimation < 0) {
            this.gameAreaEntity.restoreBkColor();
            this.bkAnimation = false;
          }
        }
        Object.keys(event.data.gameData).forEach((objectsType) => {
          switch (objectsType) {
            case 'info':
              if (this.animationTime !== false) {
                break;
              }
              var ptrClock = event.data.gameData.info[0]+event.data.gameData.info[7]+this.gameClock;
              if (event.data.gameData.info[0] < 2) {
                ptrClock = event.data.gameData.info[0];
              }
              var maxClock = (this.airSupply-36+1)*(256/4);
              if (ptrClock > maxClock) {
                this.sendEvent(1, {id: 'crash'});
              }
              this.app.airValue = 1-(ptrClock/maxClock);
              this.gameInfoEntity.airEntity.value = this.app.airValue;
              if (this.app.score != event.data.gameData.info[6]) {
                this.app.score = event.data.gameData.info[6];
                this.gameInfoEntity.scoreEntity.setText(this.app.score.toString().padStart(6, '0'));
              }
              for (var l = 0; l < this.app.lives; l++) {
                this.gameInfoEntity.liveEntities[l].x = event.data.gameData.info[3]%4*2+l*16;
                this.gameInfoEntity.liveEntities[l].frame = event.data.gameData.info[3]%4;
              }                
              break;
              
            case 'floors':
            case 'walls':
            case 'nasties':
            case 'extra':
              break;

            default:  
              this.gameAreaEntity.updateData(event.data.gameData, objectsType);
          }
        });
        var counter = event.data.gameData.info[0];
        if (this.fps.lastCounter !== false && counter > this.fps.lastCounter) {
          this.fps.ticks += counter-this.fps.lastCounter;
        }
        this.fps.lastCounter = counter;
        this.fps.messageDraws++;
        this.drawModel();
        this.needDraw = false;
        break;

      case 'playSound':
        this.sendEvent(0, {id: 'playSound', bus: event.data.bus, sound: event.data.sound, options: false});
        break;

      case 'stopAudioBus':
        this.sendEvent(0, {id: 'stopAudioBus', bus: event.data.bus});
        break;

      case 'caveDone':
        var ptrClock = event.data.gameData.info[0]+event.data.gameData.info[7]+this.gameClock;
        var maxClock = (this.airSupply-36+1)*(256/4);
        this.undisplayedScore = maxClock-ptrClock;
        this.app.score += this.undisplayedScore;
        this.sendEvent(0, {id: 'caveDone'});
        break;

      case 'crash':
        this.sendEvent(1, {id: 'crash'});
        break;
    }
  } // getWorkerMessage

} // CaveModel
