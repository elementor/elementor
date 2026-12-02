import { throttleToFrame } from '../throttle-to-frame';

describe( 'throttleToFrame', () => {
	beforeEach( () => {
		jest.useFakeTimers();
	} );

	afterEach( () => {
		jest.useRealTimers();
	} );

	it( 'should run once on the next frame with the last arguments', () => {
		// Arrange.
		const fn = jest.fn();
		const throttledFn = throttleToFrame( fn );

		// Act.
		throttledFn( 1 );
		throttledFn( 2 );
		throttledFn( 3 );

		// Assert.
		expect( fn ).not.toHaveBeenCalled();

		// Act.
		jest.runAllTimers();

		// Assert.
		expect( fn ).toHaveBeenCalledTimes( 1 );
		expect( fn ).toHaveBeenCalledWith( 3 );
	} );

	it( 'should schedule a new frame after the pending one ran', () => {
		// Arrange.
		const fn = jest.fn();
		const throttledFn = throttleToFrame( fn );

		// Act.
		throttledFn();
		jest.runAllTimers();
		throttledFn();
		jest.runAllTimers();

		// Assert.
		expect( fn ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'should cancel the pending frame', () => {
		// Arrange.
		const fn = jest.fn();
		const throttledFn = throttleToFrame( fn );

		// Act.
		throttledFn();
		throttledFn.cancel();
		jest.runAllTimers();

		// Assert.
		expect( fn ).not.toHaveBeenCalled();
		expect( throttledFn.pending() ).toBe( false );
	} );

	it( 'should flush immediately and drop the pending frame', () => {
		// Arrange.
		const fn = jest.fn();
		const throttledFn = throttleToFrame( fn );

		// Act.
		throttledFn();
		throttledFn.flush( 'now' );

		// Assert.
		expect( fn ).toHaveBeenCalledTimes( 1 );
		expect( fn ).toHaveBeenCalledWith( 'now' );

		// Act.
		jest.runAllTimers();

		// Assert.
		expect( fn ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should determine if a frame is pending', () => {
		// Arrange.
		const throttledFn = throttleToFrame( () => null );

		// Assert.
		expect( throttledFn.pending() ).toBe( false );

		// Act.
		throttledFn();

		// Assert.
		expect( throttledFn.pending() ).toBe( true );

		// Act.
		jest.runAllTimers();

		// Assert.
		expect( throttledFn.pending() ).toBe( false );
	} );
} );
