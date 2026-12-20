# Aseprite MCP 비교와 0.2.0 개발 근거

## 조사 범위

공개 GitHub 프로젝트 7개의 기본 브랜치 README와 공개 도구 설명을 비교했다. shin2344234 구현은 로컬에 설치된 0.1.1의 README와 Lua 런타임도 확인했다. 전체 프로젝트를 설치하거나 같은 버전으로 고정해 비교한 성능 벤치마크는 아니다. 아래에서 미확인은 해당 자료에 명시적인 도구 계약이 보이지 않았다는 뜻이다. Lua로 직접 구현 가능한 기능과 에이전트가 바로 호출할 수 있는 기능은 구분했다. 링크의 기본 브랜치는 바뀔 수 있다.

## 기존 구현에서 배울 점

| 프로젝트 | 확인한 공개 인터페이스 | 제품 설계에 미치는 영향 |
|---|---|---|
| [mattt](https://github.com/mattt/aseprite-mcp) | 스크립트 실행과 inspect_export 두 도구로 Lua와 PNG 확인을 연결 | 도구 수를 품질 지표로 쓰지 않는다. 반복 검토 로직을 매번 모델이 작성할 필요가 없게 한다. |
| [letsagents](https://github.com/letsagents/aseprite-mcp) | 헤드리스 Lua와 76종 도구. 타일맵, 트윈, 프레임, 팔레트 등 | 기능 범위는 여기가 앞선다. 우리 서버에는 트윈과 타일맵이 없다. |
| [shin2344234](https://github.com/shin2344234/aseprite-mcp) | 배치와 Live, get_cels, link_cels, undo_redo, save=false, render_preview. 설치본 runtime.lua에서도 image.id 비교 확인 | 공유 이미지 조회는 선례가 있다. 연결 생성은 이 구현의 Live 경로가 필요하다. 우리는 우선 공유 이미지 수정 자체를 거부한다. |
| [giangdvdotdev](https://github.com/giangdvdotdev/aseprite-mcp) | 활성 문서, 선택 영역, 실시간 그리기와 실행 취소 | GUI 협업에는 원본 파일 해시만으로 부족하다. Live 개발 시 활성 문서와 편집 버전 검사가 필요하다. |
| [C0wRat](https://github.com/C0wRat/aseprite-mcp) | 실패 시 저장하지 않는 batch, 여러 프레임·태그 미리보기, 어니언 스킨, 선택적 Lua | 일괄 처리와 미리보기는 이미 존재한다. 유효한 명령이 의도한 범위까지 지켰는지 별도로 검사한다. |
| [youmucz](https://github.com/youmucz/aseprite-mcp) | 연결 셀, 팔레트 조화와 참고 이미지 분석, 디더링 | 색상 분석 자체도 선례가 있다. 향후 팔레트 제약은 허용 색상 외의 픽셀을 좌표와 함께 반환하도록 설계한다. |
| [jcscocca](https://github.com/jcscocca/aseprite-mcp) | read_pixels 영역 판독, 좌표 격자, 전체 프레임 미리보기, Lua 배치 | 확대 화면과 픽셀 판독은 상호 보완적이다. 우리 서버에는 임의 영역의 원시 픽셀 조회가 아직 없다. |

## 공식 API 기준으로 본 공백

공식 API는 에디터가 제공하는 기능을 설명한다. 아래의 편집 제한과 검토 절차는 이 프로젝트가 정의한 동작이다. 조사한 자료에서 검토 시점의 원본·계획 확인, 숨은 셀을 포함한 순변경량, 저장 직전의 영역 제한을 함께 제공하는 전용 인터페이스는 확인하지 못했다. 이 관찰만으로 다른 구현에 해당 기능이 없다고 단정할 수 없다.

| 공식 근거 | 놓치기 쉬운 동작 | 이번 결정 및 재현 방법 |
|---|---|---|
| [Layer.layers / isVisible](https://github.com/aseprite/api/blob/main/api/layer.md) | 자식 레이어가 visible이어도 부모가 숨겨질 수 있다. 이름 중복도 가능하다. | inspect.details로 인덱스 경로와 상위 그룹 상태를 반영한다. 숨은 자식 수정 후 합성 0, 셀 1을 확인한다. |
| [Linked Cels](https://www.aseprite.org/docs/linked-cels/) · [Image.id](https://github.com/aseprite/api/blob/main/api/image.md) | 한 이미지가 두 프레임에 연결될 수 있다. | 문서 안에서 동일 이미지 참조 수를 세고, 공유 이미지 편집 시 실패시킨다. [파일 규격](https://github.com/aseprite/aseprite/blob/main/docs/ase-file-specs.md)의 0x2005 type 1로 테스트 전용 파일을 구성한다. |
| [Cel.image, position, opacity, zIndex](https://github.com/aseprite/api/blob/main/api/cel.md) | 셀을 삭제 후 다시 생성하면 셀 속성이 달라질 수 있다. | 기존 셀에 이미지를 할당한다. 재개방 후 위치 (3,4), 3×3, opacity 173, zIndex 1을 확인했다. 임의 사용자 데이터 전체 보존은 미검증이다. |
| [Image:drawSprite, pixels](https://github.com/aseprite/api/blob/main/api/image.md) | 합성 결과만 비교하면 가려진 픽셀을 놓친다. | 선택한 프레임, 패치 또는 시간 변경 대상, 추가 프레임을 합성 비교하고 대상 셀도 별도 비교한다. 여러 번 덧그린 픽셀은 최종 차이로 한 번만 센다. |
| [Tag](https://github.com/aseprite/api/blob/main/api/tag.md) · [Sprite](https://github.com/aseprite/api/blob/main/api/sprite.md) | 태그나 시간만 바뀌면 합성 픽셀 차이가 없다. | 추가 태그·레이어와 변경 전후 시간을 반환한다. 픽셀 제한 사용 시 구조 변경을 거부한다. 태그 범위 전체를 재생 검증하지 않는다. |
| [Aseprite CLI](https://www.aseprite.org/docs/cli/) | 배치 호출 사이에 원본이 바뀔 수 있다. | 검토 ID를 전달한 경우 편집 시작 때 원본 스냅샷과 정규화한 계획, 패키지 버전을 확인한다. 작업 중 원본 잠금이나 권한 부여 기능은 없다. |

## 검증과 다음 개발 순서

0.2.0 설치 아카이브를 별도 디렉터리에서 설치했다. macOS Apple Silicon, Node 24.12.0, Aseprite 1.3.18.7에서 실제 stdio MCP 27회 호출을 포함한 테스트가 통과했다. 예상 오류, 이미지 응답, 구조화된 결과, 원본 동일성 검사를 포함한다. 저장 시 투명 영역 잘림, 색상 프로파일 변환 등 모든 직렬화 차이를 검출하지 않는다.

소스에서 npm ci --ignore-scripts 후 npm test로 재현할 수 있다. 설치 패키지의 실행 파일을 검사하려면 TEST_SERVER 환경 변수에 설치된 server.mjs 절대 경로를 지정하고 소스의 테스트를 실행한다.

1. 저장 후보 파일을 다시 열어 선택한 셀과 메타데이터를 재검증하고 차이가 있으면 발행하지 않는다. 사용자 데이터, 색상 프로파일, 빈 셀과 캔버스 바깥 셀을 포함한 테스트를 우선한다.
2. 영역 픽셀 조회와 색상 제한을 추가하고 같은 작업을 7개 구현에서 비교한다. 원본 보존, 의도 밖 픽셀 수, 호출 수, 응답 크기, 소요 시간을 개별 기록한다.
3. Live 확장은 별도 개발한다. 활성 문서 변경 시 중단, 한 작업 한 번의 실행 취소, 재연결 시 오래된 요청 폐기를 통과 기준으로 둔다.
4. Windows와 Linux 설치 경로, 요청 길이, 하드 링크 지원 여부를 검증하고 배포명과 라이선스를 결정한다. 공개 배포는 아직 비활성화되어 있다.
