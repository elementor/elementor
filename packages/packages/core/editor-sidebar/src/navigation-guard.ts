type NavigationGuard = ( proceed: () => void ) => void;

let currentGuard: NavigationGuard | null = null;

export function registerSidebarNavigationGuard( guard: NavigationGuard ) {
	currentGuard = guard;

	return () => {
		if ( currentGuard === guard ) {
			currentGuard = null;
		}
	};
}

export function runSidebarNavigation( proceed: () => void ) {
	if ( ! currentGuard ) {
		proceed();

		return;
	}

	currentGuard( proceed );
}
