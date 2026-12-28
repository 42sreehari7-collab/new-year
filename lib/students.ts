export interface RosterStudent {
  id: number;
  name: string;
}

/**
 * Exact 31 student names provided verbatim for New Year Secret Friend 2027.
 * Do NOT modify spelling, spacing, or punctuation.
 */
export const STUDENT_ROSTER: readonly RosterStudent[] = [
  { id: 1, name: 'ADARSH K' },
  { id: 2, name: 'ADARSH.S' },
  { id: 3, name: 'ANJANA J' },
  { id: 4, name: 'ATHULYA AJAY.P' },
  { id: 5, name: 'GOURI G MOHAN' },
  { id: 6, name: 'KARTHIK RAJ R.N' },
  { id: 7, name: 'PRAVEENA .S' },
  { id: 8, name: 'RUDRA RAJEEV' },
  { id: 9, name: 'SADHIKAMADHAVI M' },
  { id: 10, name: 'SREELAKSHMI M P' },
  { id: 11, name: 'SREYA KRISHNA PU' },
  { id: 12, name: 'VINAYA SURYA' },
  { id: 13, name: 'AAYUSH. P' },
  { id: 14, name: 'ABHINAVKRISHNAN.O.S' },
  { id: 15, name: 'AKASH KASHINADH K A' },
  { id: 16, name: 'AKSHAY.M' },
  { id: 17, name: 'ANAGHA .S' },
  { id: 18, name: 'ARCHANA .S' },
  { id: 19, name: 'DEVADATH PS' },
  { id: 20, name: 'DHIRAJ.D.V' },
  { id: 21, name: 'GOWRI NANDA.O.B' },
  { id: 22, name: 'KRISHNA PRASAD.M.H' },
  { id: 23, name: 'KRISHNADEEP A' },
  { id: 24, name: 'MAHADEV VINOD MENON' },
  { id: 25, name: 'MALAVIKA.M' },
  { id: 26, name: 'P DEEPAK' },
  { id: 27, name: 'S.SAYANTH KRISHNA' },
  { id: 28, name: 'SABARI DAS.K.T' },
  { id: 29, name: 'SAI KIRAN R' },
  { id: 30, name: 'SREEHARI S' },
  { id: 31, name: 'SREYA T' },
] as const;

export const STUDENT_COUNT = STUDENT_ROSTER.length; // 31

export const STUDENT_NAME_BY_ID: ReadonlyMap<number, string> = new Map(
  STUDENT_ROSTER.map((s) => [s.id, s.name])
);

export function isValidStudentId(id: number): boolean {
  return Number.isInteger(id) && id >= 1 && id <= STUDENT_COUNT;
}
