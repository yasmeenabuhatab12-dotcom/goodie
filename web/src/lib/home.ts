import type { Role } from '../api/types';
/** Where each role lands after login. */
export const homeFor = (role?: Role) => (role === 'VENDOR' ? '/vendor' : role === 'ADMIN' ? '/admin' : '/explore');
