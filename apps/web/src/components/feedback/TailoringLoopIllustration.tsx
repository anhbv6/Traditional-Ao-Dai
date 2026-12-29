"use client";

import React from "react";
import { motion, useReducedMotion } from "motion/react";

/**
 * Minh họa động 404 mang bản sắc tiệm may áo dài Thiên Canh (phong cách flat editorial tối giản):
 * Mũi kim + chỉ lụa đỏ đô chạy bám đúng vòng nét đứt r=56 quanh khung thêu gỗ & gối cắm kim nhung đỏ,
 * bên cạnh cuộn chỉ gỗ xoay đều và thước dây may đo. Tôn trọng `useReducedMotion`.
 */
export function TailoringLoopIllustration() {
  const reduceMotion = Boolean(useReducedMotion());

  return (
    <svg
      viewBox="0 0 380 290"
      fill="none"
      role="img"
      aria-label="Minh họa kim chỉ khâu vòng tròn trên khung thêu gỗ"
      className="h-auto w-full max-w-[380px] select-none"
    >
      {/* Bóng đổ nền mềm giúp các vật thể đứng vững trên mặt bàn */}
      <ellipse cx="182" cy="244" rx="110" ry="16" fill="var(--border)" opacity="0.6" />
      <ellipse cx="312" cy="236" rx="28" ry="7" fill="var(--border)" opacity="0.52" />
      <ellipse cx="62" cy="231" rx="28" ry="6.5" fill="var(--border)" opacity="0.48" />

      {/* Sợi chỉ nối mềm từ cuộn chỉ sang khung thêu */}
      <path
        d="M286 218 C268 228, 250 222, 236 208"
        stroke="var(--primary-color)"
        strokeOpacity="0.55"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Thước dây may đo cuộn gọn bên trái dưới */}
      <g>
        <path
          d="M66 226 C84 226, 98 222, 112 225 L112 232 C97 229, 83 233, 66 233 Z"
          fill="#E5CA94"
          stroke="#B89056"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <line x1="80" y1="226" x2="80" y2="230" stroke="#7A5D30" strokeWidth="1" />
        <line x1="90" y1="225" x2="90" y2="229" stroke="#7A5D30" strokeWidth="1" />
        <line x1="100" y1="225" x2="100" y2="229" stroke="#7A5D30" strokeWidth="1" />

        <ellipse cx="56" cy="216" rx="22" ry="14" fill="#D4B070" stroke="#A67E44" strokeWidth="1.2" />
        <ellipse cx="56" cy="211" rx="22" ry="13" fill="#ECD5A3" stroke="#B89056" strokeWidth="1.2" />
        <ellipse cx="56" cy="211" rx="14" ry="8" fill="none" stroke="#B89056" strokeWidth="1" opacity="0.7" />
        <ellipse cx="56" cy="211" rx="6.5" ry="3.8" fill="var(--bg-main)" stroke="#B89056" strokeWidth="1" />
      </g>

      {/* Khung thêu gỗ tròn ở trung tâm (tâm cx=180, cy=146) */}
      <g>
        {/* Chốt siết đồng trên đỉnh khung thêu */}
        <rect x="167" y="34" width="9" height="15" rx="2" fill="#C79E72" stroke="#9E764C" strokeWidth="1.2" />
        <rect x="184" y="34" width="9" height="15" rx="2" fill="#C79E72" stroke="#9E764C" strokeWidth="1.2" />
        <rect x="159" y="39.5" width="42" height="4" rx="2" fill="#B89056" />
        <circle cx="201" cy="41.5" r="3.4" fill="#D4AF6A" stroke="#8E6B32" strokeWidth="1.1" />

        {/* Vành gỗ ngoài và vành gỗ trong */}
        <circle cx="180" cy="146" r="95" fill="#D7B48A" stroke="#AD8558" strokeWidth="1.8" />
        <circle cx="180" cy="146" r="87" fill="#E8CEA9" stroke="#C59D70" strokeWidth="1" />

        {/* Mặt vải lụa kem căng trong khung */}
        <circle cx="180" cy="146" r="83" fill="var(--bg-card)" stroke="var(--border)" strokeWidth="1.2" />

        {/* Đường chỉ khâu nét đứt cố định trên mặt vải (bán kính chính xác r=56) */}
        <circle
          cx="180"
          cy="146"
          r="56"
          stroke="var(--primary-color)"
          strokeOpacity="0.38"
          strokeWidth="1.8"
          strokeDasharray="5 6"
          strokeLinecap="round"
        />

        {/* Gối cắm kim nhung đỏ ở tâm vòng tròn */}
        <g>
          <ellipse cx="180" cy="155" rx="25" ry="17" fill="var(--border)" opacity="0.42" />
          <circle cx="180" cy="146" r="24" fill="var(--primary-color)" />
          <path d="M180 122 C173 132, 173 160, 180 170" stroke="#4D0A19" strokeOpacity="0.35" strokeWidth="1.2" />
          <path d="M180 122 C187 132, 187 160, 180 170" stroke="#4D0A19" strokeOpacity="0.35" strokeWidth="1.2" />
          <path d="M156 146 C166 139, 194 139, 204 146" stroke="#4D0A19" strokeOpacity="0.35" strokeWidth="1.2" />
          <path d="M156 146 C166 153, 194 153, 204 146" stroke="#4D0A19" strokeOpacity="0.35" strokeWidth="1.2" />
          <circle cx="180" cy="146" r="4.2" fill="#D9B675" stroke="#8C6A2E" strokeWidth="1.1" />

          {/* 3 ghim đầu ngọc cắm trên gối */}
          <line x1="168" y1="136" x2="152" y2="120" stroke="#7A726D" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="150" cy="118" r="4" fill="#FFFDF9" stroke="#C4B6A4" strokeWidth="1.1" />

          <line x1="191" y1="134" x2="205" y2="117" stroke="#7A726D" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="207" cy="115" r="3.8" fill="#D9B675" stroke="#9B7738" strokeWidth="1.1" />

          <line x1="193" y1="156" x2="209" y2="168" stroke="#7A726D" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="211" cy="170" r="3.6" fill="#E8C2C7" stroke="#B67C86" strokeWidth="1.1" />
        </g>

        {/*
          Mũi kim + sợi chỉ lụa xoay đúng tâm (180, 146) bám trọn đường nét đứt r=56:
          Vòng tròn trong suốt đối xứng r=72 ép bounding-box của <motion.g> có tâm 50% 50% chính xác tại (180, 146).
        */}
        <motion.g
          animate={reduceMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 7.5, repeat: Infinity, ease: "linear" }}
        >
          <circle cx="180" cy="146" r="72" fill="transparent" />

          {/* Đuôi sợi chỉ lụa bám chính xác cung tròn r=56 phía sau lỗ kim */}
          <path
            d="M125.9 131.5 A56 56 0 0 1 140.4 106.4"
            stroke="var(--primary-color)"
            strokeOpacity="0.4"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M140.4 106.4 A56 56 0 0 1 172.2 90.55"
            stroke="var(--primary-color)"
            strokeWidth="2.3"
            strokeLinecap="round"
          />

          {/* Mũi kim nằm tiếp tuyến trên cung tròn r=56 (tâm kim tại đỉnh trên, nghiêng nhẹ theo chiều kim đồng hồ) */}
          <g transform="translate(184 90.6) rotate(5)">
            {/* Bóng mờ mũi kim lên mặt vải */}
            <line
              x1="-15"
              y1="3.4"
              x2="17"
              y2="3.4"
              stroke="#2A1F1F"
              strokeOpacity="0.16"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Thân kim vát nhọn */}
            <path
              d="M-16 -1.5 L8 -1.2 L18 0 L8 1.2 L-16 1.5 C-17.6 1.5 -17.6 -1.5 -16 -1.5 Z"
              fill="#6D6662"
              stroke="#4B4542"
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
            <line x1="-8" y1="-0.4" x2="11" y2="-0.1" stroke="#F4EFEA" strokeWidth="0.9" strokeLinecap="round" />
            <ellipse cx="-11.5" cy="0" rx="2.3" ry="0.85" fill="var(--bg-card)" />
            <circle cx="-11.5" cy="0" r="1.15" fill="var(--primary-color)" />
          </g>
        </motion.g>
      </g>

      {/* Cuộn chỉ gỗ đỏ đô bên phải dưới */}
      <g>
        <ellipse cx="312" cy="226" rx="24" ry="8.5" fill="#C79E72" stroke="#9E764C" strokeWidth="1.2" />
        <path d="M294 176 H330 V222 C330 226, 294 226, 294 222 Z" fill="var(--primary-color)" />
        <path d="M294 185 C306 188, 318 188, 330 185" stroke="#530E1D" strokeOpacity="0.45" strokeWidth="1.2" />
        <path d="M294 195 C306 198, 318 198, 330 195" stroke="#530E1D" strokeOpacity="0.45" strokeWidth="1.2" />
        <path d="M294 205 C306 208, 318 208, 330 205" stroke="#530E1D" strokeOpacity="0.45" strokeWidth="1.2" />
        <path d="M294 215 C306 218, 318 218, 330 215" stroke="#530E1D" strokeOpacity="0.45" strokeWidth="1.2" />

        <ellipse cx="312" cy="175" rx="24" ry="8.5" fill="#E2C39B" stroke="#A88055" strokeWidth="1.2" />
        <ellipse cx="312" cy="175" rx="7" ry="2.6" fill="#8C6842" />

        {/* Chấm đánh dấu xoay quanh đúng tâm cuộn chỉ (312, 175) theo hình elip mặt trên */}
        <g transform="translate(312 175) scale(1 0.35)">
          <motion.g
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 7.5, repeat: Infinity, ease: "linear" }}
          >
            <circle cx="0" cy="0" r="18" fill="transparent" />
            <circle cx="15" cy="0" r="2.2" fill="#8C6842" opacity="0.72" />
          </motion.g>
        </g>
      </g>

      {/* Vòng chỉ nhỏ lơ lửng tinh tế phía trên bên phải */}
      <motion.path
        d="M296 92 C304 82, 318 84, 316 94 C314 102, 302 100, 306 90 C310 80, 324 76, 332 82"
        stroke="var(--accent-color)"
        strokeOpacity="0.6"
        strokeWidth="1.4"
        strokeLinecap="round"
        animate={reduceMotion ? undefined : { y: [0, -3.5, 0] }}
        transition={{ duration: 4.6, repeat: Infinity, ease: "easeInOut" }}
      />
    </svg>
  );
}
