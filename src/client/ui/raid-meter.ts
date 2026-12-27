// How close a chest is to bringing the raid: a raider's face, a bar and the number. In the chest's window, and over the chest itself.
import { RAID_AT } from '../../rules/features/waves';
import './raid-meter.css';

const IMP = '<svg viewBox="0 0 32 32" aria-hidden="true" stroke="#1d1830" stroke-width="2" stroke-linejoin="round"><path d="M6 14 4 3l8 5M26 14l2-11-8 5" fill="#ffdf86"/><circle cx="16" cy="18" r="11.500" fill="#8a65a0"/><path d="m8.500 13 6 3M23.500 13l-6 3" fill="none"/><circle cx="11.500" cy="18.500" r="2.200" fill="#fff3c0"/><circle cx="20.500" cy="18.500" r="2.200" fill="#fff3c0"/><path d="M12 24q4 2.500 8 0" fill="none"/></svg>';
export const raidMeter = (count: number) => `<div class="raid-meter ${count >= RAID_AT * 0.75 ? 'near' : ''}" role="img" aria-label="${count} of the ${RAID_AT} things that bring raiders">${IMP}<i><b style="width:${Math.min(100, count / RAID_AT * 100)}%"></b></i><strong>${count}/${RAID_AT}</strong></div>`;
