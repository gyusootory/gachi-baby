import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

/** 하단 탭이 4개로 줄면서 탭에서 빠진 화면(타임라인·캘린더·정보) 위에 붙는 '홈으로' 링크 */
export default function BackHome() {
  return (
    <Link to="/home" className="back-home">
      <ArrowLeft size={15} aria-hidden="true" /> 홈
    </Link>
  );
}
