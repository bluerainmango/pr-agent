// ⚠️ POC: 의도적 coding standards 위반 포함
// 위반 1: any 타입 사용
// 위반 2: useEffect에서 async 함수 직접 사용 (floating promise)
// 위반 3: 에러 상태 처리 없음
// 위반 4: console.log 디버그 코드 남겨둠

import { useState, useEffect } from 'react';
import { fetchUsers, deleteUser } from '../api/users';

// ❌ 위반: any 타입 사용 (TypeScript standards: use proper interface)
export default function UserList() {

}
