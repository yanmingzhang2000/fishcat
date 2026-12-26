class FishCatLive2DPreview {
    constructor() {
        this.model = null;
        this.app = null;
        this.canvas = document.getElementById('live2d-canvas');
        this.statusDot = document.getElementById('status-dot');
        this.statusText = document.getElementById('status-text');
        this.fpsCounter = document.getElementById('fps-counter');
        this.modelPosition = document.getElementById('model-position');
        this.paramsList = document.getElementById('params-list');
        this.paramCount = document.getElementById('param-count');
        
        // 模型位置和缩放
        this.modelX = 0;
        this.modelY = 0;
        this.scale = 1;
        
        // 鼠标状态
        this.isDragging = false;
        this.dragStartX = 0;
        this.dragStartY = 0;
        this.modelStartX = 0;
        this.modelStartY = 0;
        
        // 参数状态
        this.breathEnabled = true;
        this.breathPhase = 0;
        this.breathSpeed = 0.03;
        this.breathAmplitude = 1;
        
        // 测试状态
        this.testMode = null;
        this.followMouse = false;
        
        this.init();
    }

    async init() {
        try {
            this.setStatus('初始化Pixi应用...', 'loading');
            
            // 创建Pixi应用
            this.app = new PIXI.Application({
                view: this.canvas,
                transparent: true,
                antialias: true,
                resizeTo: this.canvas.parentElement,
                backgroundAlpha: 0
            });
            
            this.setStatus('加载Live2D模型...', 'loading');
            
            // 从 PIXI.live2d 获取 Live2DModel
            const { Live2DModel } = PIXI.live2d;
            
            // 加载模型
            this.model = await Live2DModel.from('public/fishcat_v3.model3.json');
            
            // 将模型添加到舞台
            this.app.stage.addChild(this.model);
            
            // 初始位置和缩放
            this.centerModel();
            
            // 更新UI
            this.updateModelInfo();
            this.updateParamsList();
            this.setupControls();
            this.setupInteractions();
            this.setupAnimationLoop();
            
            this.setStatus('模型加载完成', 'success');
            
            // 初始化自动呼吸
            this.startAutoBreath();
            
        } catch (error) {
            console.error('初始化失败:', error);
            this.setStatus(`加载失败: ${error.message}`, 'error');
        }
    }

    setStatus(text, type = 'success') {
        this.statusText.textContent = text;
        this.statusDot.className = 'status-dot';
        
        if (type === 'loading') {
            this.statusDot.classList.add('loading');
        } else if (type === 'error') {
            this.statusDot.classList.add('error');
        } else {
            this.statusDot.style.background = '#34a853';
        }
    }

    centerModel() {
        if (!this.model) return;
        
        this.scale = Math.min(this.app.screen.width, this.app.screen.height) / this.model.internalModel.height * 0.95;
        this.model.anchor.set(0.5, 0.5);
        this.model.position.set(this.app.screen.width / 2, this.app.screen.height / 2);
        this.model.scale.set(this.scale);
        
        this.updatePositionDisplay();
    }

    updateModelInfo() {
        // 从CDI3文件获取参数数量
        fetch('public/fishcat_v3.cdi3.json')
            .then(response => response.json())
            .then(data => {
                this.paramCount.textContent = data.Parameters.length;
            });
    }

    updateParamsList() {
        if (!this.model) return;
        
        this.paramsList.innerHTML = '';
        
        // 只显示关键参数（参数列表来自 CDI3 文件，避免依赖运行时 API）
        const keyParams = [
            'ParamAngleX', 'ParamAngleZ', 'ParamTailSwing', 'ParamBreath',
            'ParamEyeLOpen', 'ParamEyeROpen', 'ParamEyeBallX', 'ParamEyeBallY',
            'ParamMouthOpenY', 'ParamCheek', 'ParamEyeLSmile', 'ParamEyeRSmile'
        ];
        
        keyParams.forEach(paramId => {
            const item = document.createElement('div');
            item.className = 'param-item';
            
            const nameSpan = document.createElement('span');
            nameSpan.className = 'param-name';
            nameSpan.textContent = this.getParamDisplayName(paramId);
            
            const idSpan = document.createElement('span');
            idSpan.className = 'param-id';
            idSpan.textContent = paramId;
            
            item.appendChild(nameSpan);
            item.appendChild(idSpan);
            this.paramsList.appendChild(item);
        });
    }

    getParamDisplayName(paramId) {
        const displayNames = {
            'ParamAngleX': '头部左右转',
            'ParamAngleZ': '头部歪头',
            'ParamTailSwing': '尾巴摆动',
            'ParamBreath': '呼吸',
            'ParamEyeLOpen': '左眼开闭',
            'ParamEyeROpen': '右眼开闭',
            'ParamEyeBallX': '眼珠X',
            'ParamEyeBallY': '眼珠Y',
            'ParamMouthOpenY': '嘴巴开闭',
            'ParamCheek': '脸颊泛红',
            'ParamEyeLSmile': '左眼微笑',
            'ParamEyeRSmile': '右眼微笑',
            'ParamMouthForm': '嘴部变形'
        };
        
        return displayNames[paramId] || paramId;
    }

    setupControls() {
        // 当前导出的 moc3 里这些参数没有关键帧，禁用以免误以为可用
        ['angleZ', 'mouthOpenY', 'cheek', 'eyeLSmile', 'eyeRSmile'].forEach((id) => {
            const input = document.getElementById(id);
            input.disabled = true;
            input.closest('.control-item').querySelector('.control-label span').textContent += '（模型未绑定）';
        });
        document.getElementById('tailSwing').min = 0;

        // 绑定所有控制函数到全局作用域
        window.resetAllParameters = () => this.resetAllParameters();
        window.toggleBreath = () => this.toggleBreath();
        window.triggerBlink = () => this.triggerBlink();
        window.triggerYawn = () => this.triggerYawn();
        window.triggerSleep = () => this.triggerSleep();
        
        // 参数更新函数
        window.updateAngleX = (value) => this.updateParameter('ParamAngleX', parseFloat(value));
        window.updateAngleZ = (value) => this.updateParameter('ParamAngleZ', parseFloat(value));
        window.updateTailSwing = (value) => this.updateParameter('ParamTailSwing', parseFloat(value));
        window.updateBreath = (value) => {
            this.breathAmplitude = parseFloat(value);
            document.getElementById('breath-value').textContent = value;
        };
        window.updateEyeLOpen = (value) => this.updateParameter('ParamEyeLOpen', parseFloat(value));
        window.updateEyeROpen = (value) => this.updateParameter('ParamEyeROpen', parseFloat(value));
        window.updateEyeBallX = (value) => this.updateParameter('ParamEyeBallX', parseFloat(value));
        window.updateEyeBallY = (value) => this.updateParameter('ParamEyeBallY', parseFloat(value));
        window.updateMouthOpenY = (value) => this.updateParameter('ParamMouthOpenY', parseFloat(value));
        window.updateCheek = (value) => this.updateParameter('ParamCheek', parseFloat(value));
        window.updateEyeLSmile = (value) => this.updateParameter('ParamEyeLSmile', parseFloat(value));
        window.updateEyeRSmile = (value) => this.updateParameter('ParamEyeRSmile', parseFloat(value));
        
        // 测试函数
        window.testIdle = () => this.testIdle();
        window.testPet = () => this.testPet();
        window.testFollowMouse = () => this.testFollowMouse();
        window.exportScreenshot = () => this.exportScreenshot();
    }

    updateParameter(paramId, value) {
        if (!this.model) return;
        
        // 更新UI显示值
        const key = paramId.replace('Param', '');
        const displayId = key[0].toLowerCase() + key.slice(1) + '-value';
        const displayElement = document.getElementById(displayId);
        if (displayElement) {
            displayElement.textContent = value.toFixed(2);
        }
        
        // 更新模型参数
        this.model.internalModel.coreModel.setParameterValueById(paramId, value);
    }

    resetAllParameters() {
        // 重置所有滑块
        document.getElementById('angleX').value = 0;
        document.getElementById('angleZ').value = 0;
        document.getElementById('tailSwing').value = 0;
        document.getElementById('breath').value = 1;
        document.getElementById('eyeLOpen').value = 1;
        document.getElementById('eyeROpen').value = 1;
        document.getElementById('eyeBallX').value = 0;
        document.getElementById('eyeBallY').value = 0;
        document.getElementById('mouthOpenY').value = 0;
        document.getElementById('cheek').value = 0;
        document.getElementById('eyeLSmile').value = 0;
        document.getElementById('eyeRSmile').value = 0;
        
        // 更新显示值
        document.getElementById('angleX-value').textContent = '0.00';
        document.getElementById('angleZ-value').textContent = '0.00';
        document.getElementById('tailSwing-value').textContent = '0.00';
        document.getElementById('breath-value').textContent = '1.00';
        document.getElementById('eyeLOpen-value').textContent = '1.00';
        document.getElementById('eyeROpen-value').textContent = '1.00';
        document.getElementById('eyeBallX-value').textContent = '0.00';
        document.getElementById('eyeBallY-value').textContent = '0.00';
        document.getElementById('mouthOpenY-value').textContent = '0.00';
        document.getElementById('cheek-value').textContent = '0.00';
        document.getElementById('eyeLSmile-value').textContent = '0.00';
        document.getElementById('eyeRSmile-value').textContent = '0.00';
        
        // 重置模型参数
        this.updateParameter('ParamAngleX', 0);
        this.updateParameter('ParamAngleZ', 0);
        this.updateParameter('ParamTailSwing', 0);
        this.updateParameter('ParamEyeLOpen', 1);
        this.updateParameter('ParamEyeROpen', 1);
        this.updateParameter('ParamEyeBallX', 0);
        this.updateParameter('ParamEyeBallY', 0);
        this.updateParameter('ParamMouthOpenY', 0);
        this.updateParameter('ParamCheek', 0);
        this.updateParameter('ParamEyeLSmile', 0);
        this.updateParameter('ParamEyeRSmile', 0);
    }

    toggleBreath() {
        this.breathEnabled = !this.breathEnabled;
        document.querySelector('button[onclick="toggleBreath()"]').textContent = 
            this.breathEnabled ? '呼吸开关 (开)' : '呼吸开关 (关)';
    }

    triggerBlink() {
        if (!this.model) return;
        
        // 快速眨眼动画
        const blinkDuration = 200; // ms
        const blinkSteps = 10;
        const stepTime = blinkDuration / blinkSteps;
        
        let step = 0;
        const blinkInterval = setInterval(() => {
            const progress = step / blinkSteps;
            let eyeValue;
            
            if (step < blinkSteps / 2) {
                // 闭眼
                eyeValue = 1 - progress * 2;
            } else {
                // 睁眼
                eyeValue = (progress - 0.5) * 2;
            }
            
            this.updateParameter('ParamEyeLOpen', Math.max(0.1, eyeValue));
            this.updateParameter('ParamEyeROpen', Math.max(0.1, eyeValue));
            
            step++;
            if (step >= blinkSteps) {
                clearInterval(blinkInterval);
                // 恢复到完全睁开
                setTimeout(() => {
                    this.updateParameter('ParamEyeLOpen', 1);
                    this.updateParameter('ParamEyeROpen', 1);
                }, 50);
            }
        }, stepTime);
    }

    triggerYawn() {
        if (!this.model) return;
        
        // 打哈欠动画
        const yawnDuration = 1500; // ms
        
        // 眯眼
        this.updateParameter('ParamEyeLOpen', 0.3);
        this.updateParameter('ParamEyeROpen', 0.3);
        
        // 张嘴
        let mouthStep = 0;
        const mouthInterval = setInterval(() => {
            const progress = mouthStep / 30; // 30 steps over 1.5 seconds
            const mouthValue = Math.sin(progress * Math.PI) * 0.8;
            
            this.updateParameter('ParamMouthOpenY', mouthValue);
            
            mouthStep++;
            if (mouthStep >= 30) {
                clearInterval(mouthInterval);
                // 恢复
                setTimeout(() => {
                    this.updateParameter('ParamMouthOpenY', 0);
                    this.updateParameter('ParamEyeLOpen', 1);
                    this.updateParameter('ParamEyeROpen', 1);
                }, 300);
            }
        }, yawnDuration / 30);
    }

    triggerSleep() {
        if (!this.model) return;
        
        // 睡觉状态
        this.updateParameter('ParamEyeLOpen', 0);
        this.updateParameter('ParamEyeROpen', 0);
        this.updateParameter('ParamMouthOpenY', 0.1);
        this.updateParameter('ParamTailSwing', 0);
        
        // 轻微歪头
        this.updateParameter('ParamAngleZ', 5);
        
        // 减小呼吸幅度
        const originalAmplitude = this.breathAmplitude;
        this.breathAmplitude = 0.3;
        
        // 显示睡觉状态
        document.querySelector('button[onclick="triggerSleep()"]').textContent = '睡觉 (睡中)';
        
        // 设置定时器恢复
        setTimeout(() => {
            this.updateParameter('ParamEyeLOpen', 1);
            this.updateParameter('ParamEyeROpen', 1);
            this.updateParameter('ParamMouthOpenY', 0);
            this.updateParameter('ParamAngleZ', 0);
            this.breathAmplitude = originalAmplitude;
            document.querySelector('button[onclick="triggerSleep()"]').textContent = '睡觉';
        }, 5000);
    }

    startAutoBreath() {
        // 自动呼吸动画
        const breathLoop = () => {
            if (this.breathEnabled) {
                this.breathPhase += this.breathSpeed;
                // ParamBreath 的范围是 0..1；直接写模型，避免覆盖“呼吸强度”滑块的读数
                const breathValue = (Math.sin(this.breathPhase) + 1) / 2 * this.breathAmplitude;
                this.model.internalModel.coreModel.setParameterValueById('ParamBreath', breathValue);
            }
            requestAnimationFrame(breathLoop);
        };
        breathLoop();
    }

    setupInteractions() {
        // 鼠标移动控制视线
        this.canvas.addEventListener('mousemove', (event) => {
            if (!this.model || !this.followMouse) return;
            
            const rect = this.canvas.getBoundingClientRect();
            const x = (event.clientX - rect.left) / rect.width;
            const y = (event.clientY - rect.top) / rect.height;
            
            // 将屏幕坐标转换为模型坐标
            const eyeX = (x - 0.5) * 2; // -1 到 1
            const eyeY = (y - 0.5) * 2; // -1 到 1
            
            this.updateParameter('ParamEyeBallX', eyeX);
            this.updateParameter('ParamEyeBallY', eyeY);
        });
        
        // 鼠标拖动控制模型位置
        this.canvas.addEventListener('mousedown', (event) => {
            if (event.button === 0) { // 左键
                this.isDragging = true;
                this.dragStartX = event.clientX;
                this.dragStartY = event.clientY;
                this.modelStartX = this.model.x;
                this.modelStartY = this.model.y;
                this.canvas.style.cursor = 'grabbing';
            }
        });
        
        document.addEventListener('mousemove', (event) => {
            if (this.isDragging && this.model) {
                const dx = event.clientX - this.dragStartX;
                const dy = event.clientY - this.dragStartY;
                
                this.model.x = this.modelStartX + dx;
                this.model.y = this.modelStartY + dy;
                
                this.updatePositionDisplay();
            }
        });
        
        document.addEventListener('mouseup', () => {
            this.isDragging = false;
            this.canvas.style.cursor = 'default';
        });
        
        // 鼠标滚轮控制缩放
        this.canvas.addEventListener('wheel', (event) => {
            event.preventDefault();
            
            if (!this.model) return;
            
            const zoomFactor = event.deltaY > 0 ? 0.9 : 1.1;
            this.scale *= zoomFactor;
            this.scale = Math.max(0.1, Math.min(3, this.scale));
            
            this.model.scale.set(this.scale);
            this.updatePositionDisplay();
        });
    }

    updatePositionDisplay() {
        if (!this.model) return;
        
        const x = Math.round(this.model.x);
        const y = Math.round(this.model.y);
        const scale = Math.round(this.scale * 100);
        
        this.modelPosition.textContent = `位置: ${x}, ${y} | 缩放: ${scale}%`;
    }

    setupAnimationLoop() {
        let lastTime = performance.now();
        let frameCount = 0;
        let lastFpsUpdate = performance.now();
        
        const updateLoop = (currentTime) => {
            frameCount++;
            
            // 每秒更新一次FPS
            if (currentTime - lastFpsUpdate >= 1000) {
                const fps = Math.round((frameCount * 1000) / (currentTime - lastFpsUpdate));
                this.fpsCounter.textContent = `FPS: ${fps}`;
                frameCount = 0;
                lastFpsUpdate = currentTime;
            }
            
            // 模型由 Pixi ticker 自动更新，这里只统计 FPS
            
            lastTime = currentTime;
            requestAnimationFrame(updateLoop);
        };
        
        requestAnimationFrame(updateLoop);
    }

    testIdle() {
        // 待机测试：轻微呼吸，偶尔眨眼
        this.resetAllParameters();
        this.breathEnabled = true;
        this.breathAmplitude = 1;
        
        // 随机眨眼
        const randomBlink = () => {
            const delay = 2000 + Math.random() * 3000; // 2-5秒
            setTimeout(() => {
                if (this.testMode === 'idle') {
                    this.triggerBlink();
                    randomBlink();
                }
            }, delay);
        };
        
        this.testMode = 'idle';
        randomBlink();
    }

    testPet() {
        // 摸猫测试：歪头、眯眼、轻微尾巴摆动
        this.resetAllParameters();
        
        this.updateParameter('ParamAngleZ', 15); // 歪头
        this.updateParameter('ParamEyeLOpen', 0.7); // 眯眼
        this.updateParameter('ParamEyeROpen', 0.7);
        this.updateParameter('ParamEyeLSmile', 0.5); // 微笑眼
        this.updateParameter('ParamEyeRSmile', 0.5);
        this.updateParameter('ParamTailSwing', 0.3); // 轻微摆尾
        
        this.testMode = 'pet';
        
        // 5秒后恢复
        setTimeout(() => {
            if (this.testMode === 'pet') {
                this.resetAllParameters();
                this.testMode = null;
            }
        }, 5000);
    }

    testFollowMouse() {
        this.followMouse = !this.followMouse;
        
        const button = document.querySelector('button[onclick="testFollowMouse()"]');
        button.textContent = this.followMouse ? '视线跟随 (开)' : '视线跟随';
        
        if (!this.followMouse) {
            // 恢复视线到中心
            this.updateParameter('ParamEyeBallX', 0);
            this.updateParameter('ParamEyeBallY', 0);
        }
    }

    exportScreenshot() {
        if (!this.model) return;
        
        // 创建一个临时的canvas来绘制
        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d');
        
        tempCanvas.width = this.canvas.width;
        tempCanvas.height = this.canvas.height;
        
        // 绘制透明背景
        tempCtx.fillStyle = 'rgba(0, 0, 0, 0)';
        tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        
        // 绘制模型
        tempCtx.drawImage(this.canvas, 0, 0);
        
        // 创建下载链接
        const link = document.createElement('a');
        link.download = `fishcat-live2d-preview-${new Date().getTime()}.png`;
        link.href = tempCanvas.toDataURL('image/png');
        link.click();
        
        this.setStatus('截图已保存', 'success');
    }
}

// 当DOM加载完成后初始化应用
window.addEventListener('DOMContentLoaded', () => {
    window.previewApp = new FishCatLive2DPreview();
});