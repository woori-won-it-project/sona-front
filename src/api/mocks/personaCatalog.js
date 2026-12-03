const profiles = [
  [24, 'LOW', 'SINGLE', '사회초년생', '상품설명서의 핵심 보장 내용을 먼저 살펴봐요.'],
  [31, 'MEDIUM', 'WITH_CHILDREN', '사무직', '가입 조건과 지급 예외를 함께 확인해요.'],
  [43, 'HIGH', 'FAMILY', '자영업', '보장 한도와 자기부담금을 비교해요.'],
  [56, 'MEDIUM', 'SINGLE', '기술직', '이전 보험 가입 경험에 비추어 조건을 읽어요.'],
  [65, 'LOW', 'WITH_CHILDREN', '은퇴', '익숙하지 않은 용어는 예시와 함께 살펴봐요.'],
  [38, 'HIGH', 'FAMILY', '교육직', '용어 정의와 관련 약관 조항을 함께 확인해요.'],
  [47, 'LOW', 'SINGLE', '서비스직', '요약 설명에서 관심 있는 보장을 먼저 찾아봐요.'],
  [52, 'HIGH', 'WITH_CHILDREN', '사무직', '보장 기간과 면책 기간을 비교해요.'],
  [71, 'MEDIUM', 'FAMILY', '은퇴', '상품 안내서에서 가입 예시와 지급 조건을 대조해요.'],
];

const surnames = ['김', '이', '박', '최', '정', '강', '조', '윤', '한'];
const givenNames = ['민준', '서연', '지호', '수빈', '현우', '지유', '도윤', '유진', '은서'];

export const mockPersonaCatalog = import.meta.env.DEV
  ? surnames.flatMap((surname, group) =>
      givenNames.map((givenName, position) => {
        const index = group * givenNames.length + position;
        const [age, financialLiteracy, household, occupation, readingBehavior] =
          profiles[index % profiles.length];
        return {
          personaId: index + 1,
          name: surname + givenName,
          age: age + (index % 2),
          gender: index % 2 === 0 ? '남성' : '여성',
          financialLiteracy,
          household,
          occupation,
          readingBehavior,
          description:
            '개발 환경에서 목록 선택과 개인정보가 없는 가상 프로필 표시를 검증하기 위한 예시입니다.',
        };
      }),
    )
  : [];

export const mockPersonaById = new Map(
  mockPersonaCatalog.map((persona) => [persona.personaId, persona]),
);
