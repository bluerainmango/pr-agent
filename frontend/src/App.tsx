import UserList from './components/UserList';

export default function App() {
  return (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>PR Review POC - User Admin</h1>
      <p>
        This is an example React app for the Auto PR Review POC.
        <br />
        Edit files under <code>frontend/src/</code> and open a PR to trigger an automatic AI code review.
      </p>
      <UserList />
    </div>
  );
}
