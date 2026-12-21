# Agent Skill 비교 실험 · 0.9.0-beta.6

[전체 집계](results/SUMMARY.md) · [8회 CSV](results/trials.csv) · [상세 JSON](results/results.json) · [Live 호출 기록](results/live.json)

Codex CLI 0.179.0의 `gpt-6.3-astra` 모델과 medium 추론 설정을 고정했다. macOS arm64에서 Node 24.12.0, Steam Aseprite 1.3.18.7 API 42와 동일한 서버 빌드를 사용했다. 두 과제에서 모두 정답률은 같았고, Skill을 명시하면 검토와 비교를 더 자주 실행했다.

| 4회 합계 | 기본 MCP | MCP + Skill |
|---|---:|---:|
| 파일 정답 | 4/4 | 4/4 |
| 입력 + 출력 토큰 | 534,313 | 682,706 |
| 캐시 입력을 뺀 토큰 | 53,100 | 63,273 |
| MCP 호출 | 20 | 36 |
| 검토 ID를 다시 사용한 실행 | 0/4 | 4/4 |
| 한 픽셀 차이를 compare_images로 확인한 실행 | 1/4 | 4/4 |
| 한 픽셀 변경 한도를 적용한 실행 | 4/4 | 4/4 |

### 조건과 채점

- [동일한 과제 문장과 정답 생성기](cases.mjs)를 사용했다. 매회 새 작업 디렉터리, 새 그림 폴더, 임시 세션에서 같은 10개 배치 도구만 허용했다. Skill 조건에만 프로젝트 Skill을 설치하고 요청 맨 앞에 `$aseprite-studio`를 붙였다. 이름을 언급하지 않아도 스스로 발견하는지는 측정하지 않았다.
- 각 과제는 두 번씩 짝을 지었다. 1회차는 Badge 미사용 → 사용, Blink 사용 → 미사용 순서였다. 2회차는 각 쌍의 순서를 뒤집었다. 8회 모두 포함했다.
- Badge는 투명한 9×9 캔버스에 맨해튼 거리로 정의한 다이아몬드를 만들고 중앙 한 픽셀만 바꾼다. Blink는 9×7 크기 두 프레임 중 두 번째에만 있는 오류를 고친다. 첫 프레임에 있는 같은 색은 의도적인 디테일이다.
- 독립적인 [Aseprite 배치 판독기](../score.lua)가 두 파일을 다시 열어 모든 합성 RGBA와 크기, 프레임 수를 검사한다. Blink는 120/180ms와 입력 파일 바이트도 보존해야 한다. Badge는 특정 시간을 요구하지 않는다. 각 실행에서 두 파일 모두 맞아야 통과하며 레이어 메타데이터나 미적 완성도는 평가하지 않는다.
- Codex JSONL의 단일 `turn.completed.usage`에서 집계했다. 전체는 입력과 출력의 합, 캐시 제외는 전체에서 cached_input_tokens를 뺀 값이다. 전체 컨텍스트의 반복 입력이 포함된다. 금액으로 해석하지 않는다. 호스트의 `exec` 이벤트는 여러 MCP 호출을 묶을 수 있어 CSV에서 따로 집계한다. 도구 호출은 서버가 aseprite-studio인 `item.completed`의 MCP 호출만 세며 실패도 포함한다.
- 비교 대상은 제한된 편집 두 종류다. 작은 표본, 모델의 확률적 출력과 공유 캐시, 일부 Live 실험과의 시간 중첩 때문에 속도나 다른 모델의 성능을 일반화하지 않는다. 미사용 조건에서도 read_pixels 등으로 확인할 수 있다. 검토 ID 및 차이 비교 빈도와 실제 파일 채점은 별도 지표다.

### 재현

먼저 설치된 Aseprite, 인증된 Codex CLI와 모델 이용 권한을 확인한다. 아래 실험은 외부 모델에 시험 과제와 도구 정보, 결과를 전송하며 할당량을 사용한다. 모델 실험은 일반 테스트나 CI에서 자동 실행되지 않는다. 출력 폴더에는 비공개 로그가 있으므로 폴더 전체를 공유하지 않는다.

```sh
npm ci --ignore-scripts
npm run build
npm run bench:skill -- --run
npm run bench:skill-report -- /path/to/results.json
```

첫 명령 두 개는 환경을 준비한다. 세 번째가 실행하는 8회 시험의 결과 경로는 콘솔에 출력된다. 마지막 명령은 지정된 JSON 옆에 SUMMARY.md와 trials.csv를 생성한다. 이번 기록만 다시 집계하려면 `npm run bench:skill-report -- bench/skill/results/results.json`을 실행한다. 불완전한 턴 또는 사용량이 없으면 집계를 중단한다.

## 실제 GUI에서 Mochi 만들기

| Idle · 720ms | Walk · 800ms |
|:---:|:---:|
| ![Mochi breathing](results/mochi/Idle.gif) | ![Mochi walking](results/mochi/Walk.gif) |

[완성 파일](results/mochi/Mochi.aseprite) · [시험 오류가 있는 파일](results/mochi/Mochi-before.aseprite) · [수정 전](results/mochi/before.json) · [수정 후](results/mochi/result.json)

같은 모델이 Skill을 사용해 새 24×24 탭에 민트색 토끼를 직접 그렸다. 첫 세션은 12회, 두 번째 세션은 8회 MCP 도구를 호출했다. 실제 Live 스키마와 핸들러에 시험용 제한을 추가해 새 탭 하나만 대상으로 했다. 배치 비교의 8회에는 포함되지 않는다.

정상적인 원본을 확보한 뒤 시험 코드가 Walk 7프레임에 기준선 아래 고립 픽셀을 넣고 11프레임을 240ms로 늘렸다. 새 세션에 기준선과 목표 재생 시간, 고립 픽셀 가능성을 설명했지만 잘못된 프레임 번호와 픽셀 좌표는 주지 않았다. 모델은 7프레임 (2, 23)을 지우고 11프레임을 100ms로 복구했다. 수정 후 두 태그의 시트와 GIF 및 분석 결과가 원래 제작본과 일치했다. 기준선 검사는 최하단 불투명 픽셀을 측정하므로 개별 발의 미끄러짐을 판별하지 않는다.

### Live 재현

작업을 저장하고 다른 탭을 닫은 뒤 버전이 같은 Live 확장과 빈 편집기 하나만 실행한다. 두 모델 호출이 있으며 실험 중에는 편집기를 조작하지 않는다. 아래 DIR은 첫 번째 명령이 출력한 생성 세션 폴더다. `inject`는 현재 시험 탭에 실제 오류를 삽입한다. 정상 제작 여부와 타깃을 먼저 확인하고 한 번만 실행한다. 새 디자인과 결과는 매번 달라질 수 있다.

```sh
node bench/skill/direct.mjs create
DIR=/path/to/creation-session
node bench/skill/capture.mjs original "$DIR"
node bench/skill/capture.mjs inject "$DIR"
node bench/skill/direct.mjs repair "$DIR"
node bench/skill/capture.mjs fixed "$DIR"
```

Live는 탭을 저장하거나 닫지 않는다. 각 캡처는 단일 레이어 합성 시트와 실제 재생 시간을 이용해 별도의 편집 가능한 파일을 만들고 다시 열어 비교한다. 원본 메타데이터 전부를 백업하는 도구는 아니다. 재현 후 시험 탭을 닫고 필요하면 이전 확장을 복원한다.
