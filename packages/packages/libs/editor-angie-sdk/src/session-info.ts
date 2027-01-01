export type AngieSessionUser = {
	id: string;
	email?: string;
};

export type AngieCtaType = 'buy_credits' | 'upgrade' | 'go_pro';

export type AngieCta = {
	type: AngieCtaType;
	url: string;
};

export type AngieSessionCredits = {
	used?: number;
	quota?: number;
	plan: string;
	ctas?: AngieCta[];
};

export type AngieSessionInfo = {
	user?: AngieSessionUser;
	credits?: AngieSessionCredits;
};

// Kept on `window` because the wp-admin scripts bundle this module separately, so the script that
// fetches the session token and the script that serves the profile menu would otherwise not share it.
const SESSION_INFO_KEY = '__elementorAngieSessionInfo';

type SessionInfoHost = Window & { [ SESSION_INFO_KEY ]?: AngieSessionInfo | null };

const getHost = (): SessionInfoHost => window as SessionInfoHost;

export const setAngieSessionInfo = ( { user, credits }: AngieSessionInfo ): void => {
	getHost()[ SESSION_INFO_KEY ] = { user, credits };
};

export const getAngieSessionInfo = (): AngieSessionInfo | null => getHost()[ SESSION_INFO_KEY ] ?? null;

export const resetAngieSessionInfoForTests = (): void => {
	getHost()[ SESSION_INFO_KEY ] = null;
};
