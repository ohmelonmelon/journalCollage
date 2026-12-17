<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/12N8S1RYgJEORTe6vSMksDp_TYQ3QpvHJ

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## 单字句号

选中一张已导入的照片，在上方「单字句号」输入一个汉字（例如「冷」），画布会自动显示「冷。」。可以调整颜色、位置和字号，也可以移除贴字。贴字跟随当前照片格保存，支持撤销、重做，并会一起导出为 PDF。
