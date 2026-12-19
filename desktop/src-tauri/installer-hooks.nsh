; 摸鱼喵 FishCat NSIS 安装器钩子
;
; 背景：v0.2.7~v0.3.0 的 WebView 数据目录按版本号命名
; （webview2-v027 / webview2-v029 / webview2-v030），升级后旧目录从不回收，
; 在 %LOCALAPPDATA%\com.maggiezhang.fishcat\main\ 下持续累积。
; v0.3.1 起恢复稳定目录名 webview2，安装时清理历史版本目录。

!macro NSIS_HOOK_PREINSTALL
  ; 清理按版本号命名的历史 WebView 数据目录（不存在时 RMDir 静默跳过）
  RMDir /r "$LOCALAPPDATA\com.maggiezhang.fishcat\main\webview2-v027"
  RMDir /r "$LOCALAPPDATA\com.maggiezhang.fishcat\main\webview2-v029"
  RMDir /r "$LOCALAPPDATA\com.maggiezhang.fishcat\main\webview2-v030"
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ; 卸载时清理 WebView 数据目录（仅 LocalAppData 缓存）；
  ; %APPDATA%\com.maggiezhang.fishcat 下的存档 save.json 保留，重装后继续使用。
  RMDir /r "$LOCALAPPDATA\com.maggiezhang.fishcat"
!macroend
