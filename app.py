import os
from flask import Flask, render_template, request, jsonify
from PIL import Image, UnidentifiedImageError
from transformers import pipeline

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024
MODEL_ID = "dima806/deepfake_vs_real_image_detection"
detector = None

def get_detector():
    global detector
    if detector is None:
        detector = pipeline("image-classification", model=MODEL_ID, device=-1)
    return detector

@app.get("/")
def home():
    return render_template("index.html")

@app.post("/api/detect")
def detect():
    if "image" not in request.files:
        return jsonify(error="이미지 파일을 선택해 주세요."), 400
    file = request.files["image"]
    if not file.filename:
        return jsonify(error="파일 이름을 확인할 수 없습니다."), 400
    try:
        image = Image.open(file.stream).convert("RGB")
        image.thumbnail((1600, 1600))
    except (UnidentifiedImageError, OSError):
        return jsonify(error="JPG, PNG, WEBP 형식의 올바른 이미지인지 확인해 주세요."), 400
    try:
        predictions = get_detector()(image)
    except Exception:
        app.logger.exception("Model inference failed")
        return jsonify(error="AI 모델을 불러오거나 분석하는 중 오류가 발생했습니다. 인터넷 연결과 설치 상태를 확인해 주세요."), 503
    scores = {}
    for item in predictions:
        label = str(item["label"]).lower()
        score = float(item["score"])
        if "fake" in label or "deep" in label or "ai" in label:
            scores["fake"] = max(scores.get("fake", 0.0), score)
        elif "real" in label or "human" in label or "authentic" in label:
            scores["real"] = max(scores.get("real", 0.0), score)
    if "fake" not in scores or "real" not in scores:
        return jsonify(error="모델의 결과 라벨을 해석하지 못했습니다. 모델 설정을 확인해 주세요."), 500
    fake, real = scores["fake"], scores["real"]
    if fake >= 0.65:
        verdict, status = "딥페이크 가능성이 높음", "likely_fake"
        explanation = "모델이 이미지에서 조작 또는 AI 생성과 관련된 특징을 더 강하게 감지했습니다."
    elif fake <= 0.35:
        verdict, status = "실제 이미지일 가능성이 높음", "likely_real"
        explanation = "모델은 실제 이미지에 가까운 특징을 더 강하게 판단했습니다."
    else:
        verdict, status = "판단 보류", "inconclusive"
        explanation = "모델의 점수가 경계 구간에 있어 결과를 확정하기 어렵습니다."
    return jsonify(verdict=verdict, status=status,
                   fake_probability=round(fake * 100, 1),
                   real_probability=round(real * 100, 1),
                   explanation=explanation, model=MODEL_ID)

@app.errorhandler(413)
def too_large(_error):
    return jsonify(error="파일 크기는 8MB 이하만 업로드할 수 있습니다."), 413

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
