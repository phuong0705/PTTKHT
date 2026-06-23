const fs = require('fs');
const path = require('path');

const filesToProcess = [
  'voucher.ejs',
  'vai-tro.ejs',
  'tai-khoan.ejs',
  'suat-chieu.ejs',
  'quyen.ejs',
  'phong-chieu.ejs',
  'nhan-vien.ejs',
  'khach-hang.ejs',
  'combo.ejs',
];

const adminDir = path.join('c:\\', 'baitap', 'Project', 'doanpttkht', 'views', 'admin');

for (const filename of filesToProcess) {
  const filePath = path.join(adminDir, filename);
  let content = fs.readFileSync(filePath, 'utf8');
  
  // 1. Update section-heading
  // Find eyebrow and h1
  const headingRegex = /<div class="section-heading">\s*<p class="eyebrow">(.*?)<\/p>\s*<h1>(.*?)<\/h1>\s*<\/div>/;
  const headingMatch = content.match(headingRegex);
  
  // Find the submit button text to use as toggle button text
  const submitRegex = /<button class="button-link" type="submit">(.*?)<\/button>/;
  const submitMatch = content.match(submitRegex);
  const btnText = submitMatch ? submitMatch[1] : 'Thêm mới';
  
  if (headingMatch) {
    const newHeading = `<div class="section-heading">
    <div>
      <p class="eyebrow">${headingMatch[1]}</p>
      <h1>${headingMatch[2]}</h1>
    </div>
    <button class="button-link" id="toggleAddModalBtn">${btnText}</button>
  </div>`;
    content = content.replace(headingRegex, newHeading);
  }

  // 2. Wrap form in dialog
  const formRegex = /(<form class="admin-form"[\s\S]*?<\/form>)/;
  const formMatch = content.match(formRegex);
  if (formMatch) {
    let formContent = formMatch[1];
    
    // 3. Add cancel button inside form-actions
    // Change `<button class="button-link" type="submit">Thêm ABC</button>` to `<button ...>Lưu ABC</button>`
    const newSubmitText = btnText.replace('Thêm', 'Lưu');
    formContent = formContent.replace(
      /<button class="button-link" type="submit">.*?<\/button>/,
      `<button class="button-link" type="submit">${newSubmitText}</button>\n        <button class="button-link button-secondary" type="button" id="cancelAddModalBtn">Hủy</button>`
    );

    const wrappedForm = `<dialog id="addModal" class="modal-dialog">\n    ${formContent}\n  </dialog>`;
    content = content.replace(formRegex, wrappedForm);
  }

  // 4. Add script before footer
  const scriptContent = `<script>
  document.addEventListener('DOMContentLoaded', () => {
    const toggleBtn = document.getElementById('toggleAddModalBtn');
    const cancelBtn = document.getElementById('cancelAddModalBtn');
    const modal = document.getElementById('addModal');

    const hasError = <%= !!error %>;
    if (hasError && modal) {
      modal.showModal();
    }

    if (toggleBtn && modal) {
      toggleBtn.addEventListener('click', () => {
        modal.showModal();
      });
    }

    if (cancelBtn && modal) {
      cancelBtn.addEventListener('click', () => {
        modal.close();
      });
    }
  });
</script>
<%- include('../layouts/footer') %>`;
  content = content.replace(/<%- include\('\.\.\/layouts\/footer'\) %>/g, scriptContent);

  fs.writeFileSync(filePath, content, 'utf8');
  console.log('Processed', filename);
}

// ghe.ejs is special, it has two forms. Let's handle it separately or manually later.
