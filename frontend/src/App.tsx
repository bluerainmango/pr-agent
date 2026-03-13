import UserList from './components/UserList';

export default function App() {
  return (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>PR Review POC - User Admin</h1>
      <p>
        이 앱은 Auto PR Review POC를 위한 예시 React 앱입니다.
        <br />
        <code>frontend/src/</code> 파일을 수정하여 PR을 올리면 AI 코드 리뷰가 자동으로 달립니다.
      </p>
      <UserList />
    </div>
  );
}
