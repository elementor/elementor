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

	it( 'should hand control to the registered guard and not proceed by itself', () => {
		// Arrange.
		const proceed = jest.fn();
		const guard = jest.fn();
		const unregister = registerSidebarNavigationGuard( guard );

		// Act.
		runSidebarNavigation( proceed );

		// Assert.
		expect( guard ).toHaveBeenCalledWith( proceed );
		expect( proceed ).not.toHaveBeenCalled();

		unregister();
	} );

	it( 'should proceed again after the guard is unregistered', () => {
		// Arrange.
		const proceed = jest.fn();
		const unregister = registerSidebarNavigationGuard( jest.fn() );
		unregister();

		// Act.
		runSidebarNavigation( proceed );

		// Assert.
		expect( proceed ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should not let a stale unregister remove a newer guard', () => {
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

		unregisterNewer();
	} );
} );
