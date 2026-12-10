import { registerSidebarNavigationGuard, runSidebarNavigation } from '../navigation-guard';

describe( 'sidebar navigation guard', () => {
	it( 'should proceed immediately when no guard is registered', () => {
		// Arrange.
		const proceed = jest.fn();

		// Act.
		runSidebarNavigation( proceed );

		// Assert.
		expect( proceed ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should hand control to the latest guard, which a stale unregister does not remove', () => {
		// Arrange.
		const proceed = jest.fn();
		const newer = jest.fn();
		const unregisterOlder = registerSidebarNavigationGuard( jest.fn() );
		const unregisterNewer = registerSidebarNavigationGuard( newer );

		// Act.
		unregisterOlder();
		runSidebarNavigation( proceed );

		// Assert.
		expect( newer ).toHaveBeenCalledWith( proceed );
		expect( proceed ).not.toHaveBeenCalled();

		unregisterNewer();
	} );
} );
