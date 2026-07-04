const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const inputHtml = path.join(__dirname, 'resume.html');
const outputPdf = path.join(__dirname, 'Akshad_Dhawan_Resume.pdf');

console.log('Generating resume PDF...');
console.log(`Input HTML: ${inputHtml}`);
console.log(`Output PDF: ${outputPdf}`);

// Setup the arguments for headless Google Chrome to print HTML to PDF
const args = [
    '--headless',
    '--disable-gpu',
    `--print-to-pdf=${outputPdf}`,
    '--no-pdf-header-footer',
    inputHtml
];

execFile(chromePath, args, (error, stdout, stderr) => {
    if (error) {
        console.error('Error executing Chrome:', error);
        process.exit(1);
    }
    
    // Check if file exists and has content
    if (fs.existsSync(outputPdf)) {
        const stats = fs.statSync(outputPdf);
        if (stats.size > 0) {
            console.log(`Success! Resume PDF generated successfully.`);
            console.log(`File size: ${(stats.size / 1024).toFixed(2)} KB`);
        } else {
            console.error('Error: Generated PDF is empty (0 bytes).');
            process.exit(1);
        }
    } else {
        console.error('Error: PDF file was not created.');
        process.exit(1);
    }
});
