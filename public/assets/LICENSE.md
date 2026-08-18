# 第三方资产许可声明 / Third-Party Asset License Attribution

本目录包含时间花园使用的第三方资源。

## 音频资源（待填充）

以下 8 个音频文件位于 `public/assets/audio/` 目录，需要从 CC0/CC-BY 来源下载并以指定格式处理后方可使用：

| 文件名 | 描述 | 预期规格 | 许可要求 |
|--------|------|----------|----------|
| `rain.mp3` | 细雨绵绵 | seamless loop, 128-192kbps MP3 | CC0 或 Pixabay 免费音效 |
| `morning-birds.mp3` | 清晨鸟鸣 | seamless loop, 128-192kbps MP3 | CC0 或 Pixabay 免费音效 |
| `stream.mp3` | 溪流潺潺 | seamless loop, 128-192kbps MP3 | CC0 或 Pixabay 免费音效 |
| `wind.mp3` | 竹林微风 | seamless loop, 128-192kbps MP3 | CC0 或 Pixabay 免费音效 |
| `night-forest.mp3` | 夏夜虫鸣 | seamless loop, 128-192kbps MP3 | CC0 或 Pixabay 免费音效 |
| `campfire.mp3` | 壁炉篝火 | seamless loop, 128-192kbps MP3 | CC0 或 Pixabay 免费音效 |
| `jungle-rain.mp3` | 雨林鸟语 | seamless loop, 128-192kbps MP3 | CC0 或 Pixabay 免费音效 |
| `waterfall.mp3` | 瀑布水声 | seamless loop, 128-192kbps MP3 | CC0 或 Pixabay 免费音效 |

**处理方式**：使用 ffmpeg 无缝循环（确保首尾衔接自然），目标码率 128-192kbps CBR。

**来源建议**：
- Pixabay 音效库（需注册注明来源）
- Freesound（CC0 标注）
- 自行录制并以 CC0 发布

> ⚠️ **当前状态**：以上文件为占位符路径（`src/utils/audioEngine.ts` 中 SOUND_CATALOG 引用）。下载真实音频后将文件放入 `public/assets/audio/` 即可自动生效，无需修改代码。

---

## 其他资产

本项目中所有其他第三方资产（图片、模型等）的来源和许可信息，请参见 `docs/asset-credits.md`。

---

## 法律声明

使用本项目时，请确保所有第三方资源符合其对应的开源/免费协议。
如您替换了上述占位文件，请保留相应的来源标注。
