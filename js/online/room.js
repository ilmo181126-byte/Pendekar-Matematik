// placeholder (replaced in the online stage)
import { modal } from '../ui/dom.js';
import { t } from '../lang/index.js';
export function openOnlineMenu() { modal(t('onlineNotSetup'), '', [{ label: 'OK', value: 1 }]); }
export function hostCreate() {}
