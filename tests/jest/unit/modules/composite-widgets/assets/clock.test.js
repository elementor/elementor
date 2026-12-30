import { createClock } from 'elementor/modules/composite-widgets/assets/js/frontend/clock';

describe( 'clock', () => {
	beforeEach( () => {
		jest.useFakeTimers();
	} );

	afterEach( () => {
		jest.useRealTimers();
	} );

	it( 'should end a wait once its time has run', async () => {
		// Arrange.
		const clock = createClock();
		const onDone = jest.fn();

		// Act.
		clock.wait( 1 ).then( onDone );
		await jest.advanceTimersByTimeAsync( 999 );

		// Assert.
		expect( onDone ).not.toHaveBeenCalled();

		// Act.
		await jest.advanceTimersByTimeAsync( 1 );

		// Assert.
		expect( onDone ).toHaveBeenCalledWith( true );
	} );

	it( 'should keep the time already waited while paused, and run only when every reason is gone', async () => {
		// Arrange.
		const clock = createClock();
		const onDone = jest.fn();

		clock.wait( 1 ).then( onDone );
		await jest.advanceTimersByTimeAsync( 600 );

		// Act.
		clock.pause( 'hover' );
		clock.pause( 'focus' );
		await jest.advanceTimersByTimeAsync( 5000 );
		clock.resume( 'hover' );
		await jest.advanceTimersByTimeAsync( 5000 );

		// Assert.
		expect( onDone ).not.toHaveBeenCalled();
		expect( clock.isPaused() ).toBe( true );
		expect( clock.isPaused( 'focus' ) ).toBe( true );

		// Act.
		clock.resume( 'focus' );
		await jest.advanceTimersByTimeAsync( 399 );

		// Assert.
		expect( onDone ).not.toHaveBeenCalled();

		// Act.
		await jest.advanceTimersByTimeAsync( 1 );

		// Assert.
		expect( onDone ).toHaveBeenCalledWith( true );
	} );

	it( 'should start held by the reasons it is given', async () => {
		// Arrange.
		const clock = createClock( { pauseReasons: [ 'off-screen' ] } );
		const onDone = jest.fn();

		// Act.
		clock.wait( 1 ).then( onDone );
		await jest.advanceTimersByTimeAsync( 5000 );

		// Assert.
		expect( onDone ).not.toHaveBeenCalled();

		// Act.
		clock.resume( 'off-screen' );
		await jest.advanceTimersByTimeAsync( 1000 );

		// Assert.
		expect( onDone ).toHaveBeenCalledWith( true );
	} );

	it( 'should ignore a resume for a reason it was never paused for', async () => {
		// Arrange.
		const clock = createClock();
		const onDone = jest.fn();

		clock.wait( 1 ).then( onDone );

		// Act.
		clock.resume( 'hover' );
		clock.resume( 'hover' );
		await jest.advanceTimersByTimeAsync( 1000 );

		// Assert.
		expect( onDone ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should end the wait as not done when stopped, aborted or replaced', async () => {
		// Arrange.
		const controller = new AbortController();
		const clock = createClock( { signal: controller.signal } );

		// Act.
		const replaced = clock.wait( 1 );
		const stopped = clock.wait( 1 );

		clock.stop();

		const aborted = clock.wait( 1 );

		controller.abort();

		// Assert.
		await expect( replaced ).resolves.toBe( false );
		await expect( stopped ).resolves.toBe( false );
		await expect( aborted ).resolves.toBe( false );
		await expect( clock.wait( 1 ) ).resolves.toBe( false );
	} );
} );
