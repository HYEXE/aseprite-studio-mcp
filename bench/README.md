[동일 모델 Agent Skill 비교 및 Mochi Live 검증](skill/README.md)

# Aseprite MCP 비교 실험 · 0.8.0

[브라우저용 비교표](results/index.html) · [요약표](results/SUMMARY.md) · [측정 420건 CSV](results/runs.csv) · [커밋 목록](revisions.json)

## 무엇을 비교했나

macOS Apple Silicon, Steam Aseprite 1.3.18.7 API 42, Node 24.12.0, Python 3.13.5와 mcp 1.30.0, Go 1.27.5를 사용했다. 모든 서버는 로컬 stdio 연결이다. 비교 프로젝트 7개의 기본 브랜치를 내려받고 revisions.json에 SHA를 기록했다. 외부 프로젝트를 수정하지 않았다. giangdvdotdev의 GUI 시작 시점 문제를 피하려고 테스트 프로세스에서만 원본 Lua 전체를 2초 타이머 안에 넣었다. 설치를 유지하지 않았다.

측정은 고정된 작업을 구현한 MCP 호출 경로에 한정한다. 언어 모델이 지시를 이해하거나 코드를 생성하는 능력, 비용, 모델별 캐시 적중률은 평가하지 않았다. 생성 코드는 공개된 각 도구의 통상 입력을 사용했다. 모든 가능한 도구 조합 중 최적이라는 보장은 없다. 여기서 결과가 같은 것은 픽셀과 지정된 시간이 같다는 뜻이다. 모든 스프라이트 속성의 동일성을 의미하지 않는다.

| 구간 | 측정 단위 | 횟수 |
|---|---|---:|
| batch | 6개 공개 서버와 Studio 3개 구성 × 4과제 × 5회 | 180 |
| live | giangdvdotdev와 Studio 두 버전 × 4과제 × 5회 | 60 |
| edit | 6개 공개 서버와 Studio 두 버전 × 1과제 × 5회 | 40 |
| repeat | Studio 3개 구성 × 4과제 × 10회 | 120 |
| control | mattt의 보정 없는 Lua × 4과제 × 5회 | 20 |

기존 Studio 0.7 패키지를 base, 새 기본 서버를 studio, 새 4개 도구 전용 구성을 lean으로 기록했다. 각 서버를 시작해 초기화하고 도구 목록을 읽은 뒤 연결을 유지했다. 최초 실행 index=0과 오류 복구 검사 index=-1은 본 집계에서 제외했다. 배치에서는 과제와 회차별로 시작 순서를 바꿔 직렬 실행했다. GUI는 확장 충돌을 피하도록 별도 세션으로 실행했다. 서버 초기화와 도구 목록 조회를 합친 startup은 단일 표본이다.

### 과제와 채점

- icon은 16×16 투명 하트 78픽셀, blink는 두 번째 프레임이 180ms인 2장 애니메이션, pulse는 동일 그림의 두 번째 프레임이 1001ms인 정밀도 검사다. pip은 v0.6 여우의 7번 자세를 단일 레이어로 합친 48×48 이미지다. 정답 생성과 요청 변환은 tasks.mjs에 있다.
- 배치는 파일 저장을 포함한다. 각 구현의 자체 저장 검증은 시간에 들어간다. 측정 후 독립 실행한 score.lua가 Aseprite로 결과를 열어 모든 프레임의 RGBA를 기록했다. 전체 픽셀, 프레임 수, 크기, 재생 시간이 모두 일치해야 통과한다. 시간 1ms 차이도 불일치다. 1001ms는 의도적으로 선택한 경계 조건이므로 15/20을 일반적인 제작 실패율로 해석하면 안 된다.
- Live는 빈 GUI에서 생성과 그리기를 측정했다. 읽기 검증과 닫기는 제외했다. giangdvdotdev의 get_region은 RGB만 반환하므로 공통 채점은 RGB와 시간에 한정했다. Studio는 PNG의 원본 픽셀을 읽었고 상대는 RLE를 복원했다. 이 경로에는 투명 검정과 불투명 검정을 구분하는 검사가 없다. 최초 연결, 권한 창, 유휴 후 첫 요청의 지연은 대표하지 않는다.
- offset은 16×16 캔버스에서 (6,7)에 위치한 5×5 셀의 (8,9) 한 점만 변경한다. 새 복사본 준비는 시간에서 제외했다. 첫 프레임 합성 픽셀 전부와 셀 위치·크기·데이터 문자열, 레이어 이름, 숨은 가이드 셀 위치·크기·표본 색, 태그와 2번 프레임 시간을 채점했다. C0wRat은 셀 범위가 전체 캔버스로 확장됐고 jcscocca는 여기에 데이터 문자열도 유지되지 않았다. 두 결과 모두 합성 화면은 맞았다. youmucz는 합성 한 점이 달랐다. 구현별 보존 계약에 차이가 있으므로 본 실험의 평가 조건과 구분해야 한다.
- mattt는 Lua 실행 서버다. 배치 본표에서는 작성자가 밀리초에 0.5를 더하는 보정 코드를 제공했다. control에서는 보정을 제거했다. 두 경로의 점수 차이는 호출자가 제출한 코드의 영향이다. 시간 보정 가설은 giangdvdotdev의 공개 Lua 설명에서도 확인했다. Studio는 기본값을 먼저 기록하고 편집기에서 읽은 값이 다를 때만 보정 후 재확인한다.
- 오류 복구는 없는 파일 조회 뒤 같은 서버로 하트를 재생성했다. 본표 9개 구성 모두 오류를 반환하고 재생성에 성공했다. Compact에서는 같은 출력 이름에 대한 동시 요청 두 건 중 정확히 하나가 성공했고 원본 보존과 임시 폴더 정리를 확인했다. 장시간 부하나 강제 종료 복구는 측정하지 않았다.
- 최초 Studio Live 측정에서 두 GUI가 응답해 Session changed가 발생했다. interrupted.json은 중단 전 6건이며 별도 보관했다. 단일 GUI에서 다시 측정했다. 0.8은 대상 세션이 지정된 요청을 다른 GUI가 무시한다. 두 번째 프로세스가 떠 있는 동안 기존 대상에 보낸 live_map 읽기 20회가 통과했다. 최초 live_status는 여전히 공유 폴더로 동작하므로 한 설정 폴더에 한 GUI를 권장한다.

### 수치 해석

측정 구간은 호출 시작부터 마지막 MCP 응답까지의 벽시계 시간이다. 어댑터의 요청 생성, 토큰화와 공통 채점은 제외했다. 중앙값은 짝수 표본의 가운데 두 값 평균, p95는 오름차순 ceil(0.95×n)번째다. 5회 구간의 p95는 최대값이다. 부팅 지연, 시스템 부하, 파일 캐시와 절대 경로 길이에 따라 달라진다. 동일 과제를 동일 횟수로 넣었으나 Live와 Batch 간에 저장 비용과 검사가 다르므로 서로 순위를 매기지 않는다.

토큰은 js-tiktoken 1.0.21, o200k_base로 JSON.stringify한 {name,arguments} 및 MCP SDK 반환 객체 전체를 각각 인코딩해 합산했다. content와 structuredContent가 모두 있을 때 둘 다 포함한다. 명세는 tools 배열을 한 번 계산하고 따로 표시했다. JSON-RPC 봉투, 클라이언트별 필터, LLM 프롬프트와 추론은 포함하지 않았다. 경로는 도구가 요구하는 실제 경로다. 절대 경로 기반 서버에 추가 비용이 생길 수 있다. compact 모드는 기존 22개 기능을 4개로 제한하므로 모든 상황에 적용되는 절감률은 아니다.

### 재현

완전한 소스 ZIP에서 실행한다. README의 npm ci와 빌드가 필요하다. 이미 동봉한 보고서 재집계는 npm run bench:report로 가능하다. 새 측정 데이터는 별도 BENCH_ROOT에 기록하며 동봉한 원자료를 자동으로 바꾸지 않는다.

1. BENCH_ROOT를 전용 빈 절대 경로로 설정한다. ASEPRITE_PATH를 실행 파일로 지정한다. BENCH_ROOT에서 npm install --ignore-scripts js-tiktoken@1.0.21 /absolute/path/aseprite-studio-mcp-0.7.0.tgz 를 실행한다. 기준 패키지는 비교 자료 ZIP의 baseline 폴더에 있다.
2. revisions.json 각 키에 대해 https://github.com/OWNER/aseprite-mcp 를 BENCH_ROOT/OWNER로 체크아웃하고 기록한 SHA로 고정한다. C0wRat은 포함된 dist/server.js를 쓴다. letsagents와 shin2344234는 각각 npm ci --ignore-scripts 후 npm run build 한다. mattt에서 go build -o "$BENCH_ROOT/mattt-server" ./cmd/aseprite-mcp 를 실행한다. BENCH_ROOT/py에 Python 가상환경을 만들고 mcp==1.30.0, websockets==16.1.1, pillow를 설치한다. 어댑터가 PYTHONPATH를 선택한다.
3. 프로젝트 루트에서 아래를 실행한다. label은 매번 새로 지정한다. 표준 검사 뒤 각 results.json은 BENCH_ROOT/runs/label에 생성된다. Studio v0.8 설치본을 측정하려면 TEST_SERVER를 해당 server.mjs의 절대 경로로 지정한다.

```sh
node bench/run.mjs matched 5 base mattt C0wRat letsagents shin2344234 jcscocca youmucz studio lean
node bench/run.mjs repeat 10 base studio lean
node bench/run.mjs timingControl 5 matttRaw
node bench/edit.mjs offset base mattt C0wRat letsagents shin2344234 jcscocca youmucz studio
node bench/compact.mjs
"$ASEPRITE_PATH" -b --script-param module="$PWD/lua/timing.lua" --script "$PWD/bench/durations.lua"
```

4. GUI 검사는 전용 빈 인스턴스에서만 실행한다. 다른 작업을 열거나 측정 탭을 편집하지 않는다. Studio는 일치하는 확장 버전을 설치하고 전용 디렉터리 gui-base 또는 gui-studio를 새로 만든다. Aseprite에 --script-param bench="$BENCH_ROOT/gui-studio" --script "$PWD/bench/dispose.lua"를 전달하고 node bench/studio-live.mjs studio를 실행한다. 0.7은 base로 바꾼다. 정리 스크립트는 Bench08 이름과 완료된 ID가 일치하는 유일한 시험 문서만 닫는다. 기존 완료 표식이 없는 새 디렉터리를 쓴다.
5. giangdvdotdev는 node bench/live.mjs로 대기하고 빈 편집기에서 공개 플러그인을 ASEPRITE_MCP_PORT=19876으로 연결한다. 이 비교 서버는 로컬 WebSocket을 사용하고 테스트 탭을 저장하지 않고 닫으므로 다른 작업과 분리한다. 실제 실행에서는 앱 초기화 전 권한창 문제를 피하기 위해 2초 타이머에서 플러그인 코드를 실행했다. 비교 후 테스트 앱을 종료한다. 외부 서비스로 그림이나 API 키를 전송할 필요는 없다.
6. 새 결과를 비교하려면 별도 소스 복사본의 bench/results에 batch.json, repeat.json, lua-control.json, edit.json 및 각 GUI의 live.json을 live-base.json, live-studio.json, giangdvdotdev.json으로 복사한 뒤 npm run bench:report를 사용한다. HTML 본문은 이 릴리스의 해설이므로 다른 환경의 수치는 summary.json을 기준으로 한다.

전체 65,535개 값 검사는 실제 편집기 속성을 직접 쓰고 읽은 결과다. 별도 파일을 그만큼 생성하지 않았다. 1,001ms 파일 저장·재개방은 본표와 반복 검사에 포함된다.
