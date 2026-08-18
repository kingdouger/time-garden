// Preload script - 在渲染进程加载前运行
// 用于安全地暴露 Node.js API 给渲染进程

const { contextBridge } = require('electron');

// 暴露应用信息给渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  getAppVersion: () => '1.0.0',
  isElectron: true,
});
