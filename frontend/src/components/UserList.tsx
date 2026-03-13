// ⚠️ POC: 의도적 coding standards 위반 포함
// 위반 1: any 타입 사용
// 위반 2: useEffect에서 async 함수 직접 사용 (floating promise)
// 위반 3: 에러 상태 처리 없음
// 위반 4: console.log 디버그 코드 남겨둠

import { useState, useEffect } from 'react';
import { fetchUsers, deleteUser } from '../api/users';

// ❌ 위반: any 타입 사용 (TypeScript standards: use proper interface)
export default function UserList() {
  const [users, setUsers] = useState<any[]>([]); // ❌ any[] 대신 User[] 사용해야 함
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    // ❌ 위반: useEffect 내 async IIFE 미사용, floating promise
    fetchUsers().then((data: any) => { // ❌ any 타입
      console.log('Fetched users:', data); // ❌ 위반: 디버그 console.log 제거해야 함
      setUsers(data);
      setLoading(false);
    });
    // ❌ 위반: 에러 핸들링 없음 (.catch 누락)
  }, []);

  // ❌ 위반: 삭제 함수에 확인 다이얼로그 없음, async/await 미사용
  const handleDelete = (id: number) => {
    deleteUser(id); // ❌ 위반: await 없이 Promise 호출 (floating promise)
    setUsers(users.filter((u: any) => u.id !== id)); // ❌ any 타입, 낙관적 업데이트 에러 처리 없음
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      <h2>User Management</h2>
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user: any) => ( // ❌ any 타입
            <tr key={user.id}>
              <td>{user.id}</td>
              <td>{user.name}</td>
              <td>{user.email}</td>
              <td>{user.role}</td>
              <td>
                <button onClick={() => handleDelete(user.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
