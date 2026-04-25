# Anniversary Photo Book

결혼기념일 사진을 포토북처럼 감상할 수 있는 정적 웹사이트입니다.  
스택은 `Vite + React + TypeScript + Tailwind CSS + Framer Motion`입니다.

## 시작하기

```bash
npm install
npm run dev
```

개발 서버 기본 주소는 보통 `http://localhost:5173`입니다.

## 빌드

```bash
npm run build
npm run preview
```

빌드 결과물은 `dist/`에 생성됩니다.

## 프로젝트 구조

```text
public/
  images/
    anniversary/
src/
  components/
  data/
  hooks/
  lib/
scripts/
```

- `public/images/anniversary/`: 원본 사진 파일
- `public/images/anniversary/optimized/`: 캐러셀용 최적화 이미지
- `src/data/photos.ts`: 사진 메타데이터
- `scripts/sync-photo-comments.js`: 엑셀 코멘트를 `photos.ts`에 동기화하는 스크립트

## 사진 코멘트 자동 동기화

1. 프로젝트 루트의 `picture_comment.xlsx`를 수정하고 저장합니다.
2. `vercel --prod`를 실행합니다.
3. 배포 빌드 전에 `npm run sync:photo-comments`가 자동 실행됩니다.
4. 엑셀의 B열은 `title`, C열은 `description`으로 `src/data/photos.ts`에 먼저 반영된 뒤 배포가 이어집니다.

수동으로 먼저 동기화만 하고 싶다면 아래 명령을 실행하면 됩니다.

```bash
npm run sync:photo-comments
```
