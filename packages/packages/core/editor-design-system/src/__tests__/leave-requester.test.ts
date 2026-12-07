import { registerLeaveRequester, requestLeave } from '../leave-requester';

describe( 'leave requester', () => {
	it( 'should run the continuation immediately when nothing is registered', () => {
		// Arrange.
		const after = jest.fn();

		// Act.
		requestLeave( after );

		// Assert.
		expect( after ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should delegate to the registered requester', () => {
		// Arrange.
		const after = jest.fn();
		const requester = jest.fn();
		const unregister = registerLeaveRequester( requester );

		// Act.
		requestLeave( after );

		// Assert.
		expect( requester ).toHaveBeenCalledWith( after );
		expect( after ).not.toHaveBeenCalled();

		unregister();
	} );

	it( 'should not let a stale unregister remove a newer requester', () => {
		// Arrange.
		const newer = jest.fn();
		const unregisterOlder = registerLeaveRequester( jest.fn() );
		const unregisterNewer = registerLeaveRequester( newer );

		// Act.
		unregisterOlder();
		requestLeave( jest.fn() );

		// Assert.
		expect( newer ).toHaveBeenCalledTimes( 1 );

		unregisterNewer();
	} );
} );
