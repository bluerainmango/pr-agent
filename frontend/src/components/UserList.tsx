// ⚠️ POC: Intentional coding standards violations included
// Violation 1: use of any type
// Violation 2: async function used directly in useEffect (floating promise)
// Violation 3: no error state handling
// Violation 4: debug console.log left in code

import { useState, useEffect } from 'react';
import { fetchUsers, deleteUser } from '../api/users';

// ❌ Violation: any type used (TypeScript standards: use a proper interface)
export default function UserList() {

    return (<></>)
}
