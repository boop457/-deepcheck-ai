const input = document.getElementById('fileInput');
const dropzone = document.getElementById('dropzone');
const preview = document.getElementById('preview');
const analyzeBtn = document.getElementById('analyzeBtn');
const fileRow = document.getElementById('fileRow');
let selectedFile = null;

function setFile(file) {
  if (!file) return;
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) { alert('JPG, PNG, WEBP 이미지만 선택할 수 있습니다.'); return; }
  if (file.size > 8 * 1024 * 1024) { alert('파일 크기는 8MB 이하만 가능합니다.'); return; }
  selectedFile = file;
  document.getElementById('fileName').textContent = file.name;
  fileRow.hidden = false;
  preview.src = URL.createObjectURL(file);
  preview.style.display = 'block';
  dropzone.querySelector('.upload-icon').style.display = 'none';
  dropzone.querySelector('strong').style.display = 'none';
  dropzone.querySelector('span').style.display = 'none';
  analyzeBtn.disabled = false;
  document.getElementById('result').hidden = true;
}
input.addEventListener('change', e => setFile(e.target.files[0]));
['dragenter','dragover'].forEach(evt => dropzone.addEventListener(evt, e => {e.preventDefault();dropzone.classList.add('drag');}));
['dragleave','drop'].forEach(evt => dropzone.addEventListener(evt, e => {e.preventDefault();dropzone.classList.remove('drag');}));
dropzone.addEventListener('drop', e => setFile(e.dataTransfer.files[0]));
document.getElementById('removeBtn').addEventListener('click', () => {
  selectedFile = null; input.value = ''; preview.src = ''; preview.style.display = 'none';
  dropzone.querySelector('.upload-icon').style.display = '';
  dropzone.querySelector('strong').style.display = '';
  dropzone.querySelector('span').style.display = '';
  fileRow.hidden = true; analyzeBtn.disabled = true;
});
analyzeBtn.addEventListener('click', async () => {
  if (!selectedFile) return;
  analyzeBtn.disabled = true; analyzeBtn.textContent = 'AI가 이미지를 분석하고 있습니다...';
  const data = new FormData(); data.append('image', selectedFile);
  try {
    const response = await fetch('/api/detect', {method:'POST', body:data});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || '분석에 실패했습니다.');
    document.getElementById('result').hidden = false;
    document.getElementById('verdict').textContent = result.verdict;
    document.getElementById('explanation').textContent = result.explanation;
    document.getElementById('fakeValue').textContent = result.fake_probability + '%';
    document.getElementById('realValue').textContent = result.real_probability + '%';
    document.getElementById('fakeBar').style.width = result.fake_probability + '%';
    document.getElementById('realBar').style.width = result.real_probability + '%';
    document.getElementById('result').scrollIntoView({behavior:'smooth',block:'start'});
  } catch (error) { alert(error.message); }
  finally { analyzeBtn.disabled = false; analyzeBtn.innerHTML = 'AI 판독 시작 <span>→</span>'; }
});
