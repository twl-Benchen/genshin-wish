# 兩頁共用的介面文字 (分頁列、分享視窗、QR code 區塊)
# 英文字串裡的撇號一律用 ’，不要用 '，否則放進 JS 單引號字串會斷掉
T = [
    ('>計算</button>', '>Calculator</button>', '>計算</button>', '>계산</button>'),
    ('aria-label="頁面"', 'aria-label="Page"', 'aria-label="ページ"', 'aria-label="페이지"'),
    ('<span class="ic">↓</span>下載圖片', '<span class="ic">↓</span>Download image', '<span class="ic">↓</span>画像を保存', '<span class="ic">↓</span>이미지 저장'),
    ('<span class="ic">↗</span>分享圖片', '<span class="ic">↗</span>Share image', '<span class="ic">↗</span>画像を共有', '<span class="ic">↗</span>이미지 공유'),
    ('aria-label="關閉"', 'aria-label="Close"', 'aria-label="閉じる"', 'aria-label="닫기"'),
    ('aria-label="網站的 QR code"', 'aria-label="QR code for this site"', 'aria-label="このサイトのQRコード"', 'aria-label="사이트 QR 코드"'),
    ('<b>把這個網站分享給朋友</b>', '<b>Share this site with friends</b>', '<b>このサイトを友達に共有</b>', '<b>친구에게 이 사이트 공유하기</b>'),
    ('<span class="ic">⧉</span>複製網址', '<span class="ic">⧉</span>Copy link', '<span class="ic">⧉</span>URLをコピー', '<span class="ic">⧉</span>링크 복사'),
    ('>圖片產生中…<', '>Creating image…<', '>画像を作成中…<', '>이미지 만드는 중…<'),
    ("'圖片產生中…'", "'Creating image…'", "'画像を作成中…'", "'이미지 만드는 중…'"),
    ("'圖片產生失敗，請重新整理後再試一次。'", "'Could not create the image. Reload the page and try again.'", "'画像を作成できませんでした。ページを再読み込みしてもう一度お試しください。'", "'이미지를 만들지 못했습니다. 새로고침 후 다시 시도해 주세요.'"),
    ("ok ? '已複製' : '請手動選取網址複製'", "ok ? 'Copied' : 'Select the link and copy it manually'", "ok ? 'コピーしました' : 'URLを選択して手動でコピーしてください'", "ok ? '복사했습니다' : '링크를 직접 선택해 복사해 주세요'"),
    ('alt="這次計算結果的分享圖"', 'alt="Image of this result"', 'alt="今回の計算結果の画像"', 'alt="이번 계산 결과 이미지"'),
    ("'這次計算結果的分享圖'", "'Image of this result'", "'今回の計算結果の画像'", "'이번 계산 결과 이미지'"),
    ('<span class="ic"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><circle cx="12" cy="3.5" r="2" fill="currentColor"/><circle cx="4" cy="8" r="2" fill="currentColor"/><circle cx="12" cy="12.5" r="2" fill="currentColor"/><path d="M10.3 4.5 5.7 7M5.7 9l4.6 2.5" stroke="currentColor" stroke-width="1.4" fill="none"/></svg></span>分享結果</button>',
     '<span class="ic"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><circle cx="12" cy="3.5" r="2" fill="currentColor"/><circle cx="4" cy="8" r="2" fill="currentColor"/><circle cx="12" cy="12.5" r="2" fill="currentColor"/><path d="M10.3 4.5 5.7 7M5.7 9l4.6 2.5" stroke="currentColor" stroke-width="1.4" fill="none"/></svg></span>Share result</button>',
     '<span class="ic"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><circle cx="12" cy="3.5" r="2" fill="currentColor"/><circle cx="4" cy="8" r="2" fill="currentColor"/><circle cx="12" cy="12.5" r="2" fill="currentColor"/><path d="M10.3 4.5 5.7 7M5.7 9l4.6 2.5" stroke="currentColor" stroke-width="1.4" fill="none"/></svg></span>結果を共有</button>',
     '<span class="ic"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><circle cx="12" cy="3.5" r="2" fill="currentColor"/><circle cx="4" cy="8" r="2" fill="currentColor"/><circle cx="12" cy="12.5" r="2" fill="currentColor"/><path d="M10.3 4.5 5.7 7M5.7 9l4.6 2.5" stroke="currentColor" stroke-width="1.4" fill="none"/></svg></span>결과 공유</button>'),
    ('<span id="resultImgLabel">分享結果</span>', '<span id="resultImgLabel">Share result</span>', '<span id="resultImgLabel">結果を共有</span>', '<span id="resultImgLabel">결과 공유</span>'),
    ('<span>✦</span>分享結果</h2>', '<span>✦</span>Share result</h2>', '<span>✦</span>結果を共有</h2>', '<span>✦</span>결과 공유</h2>'),
]
