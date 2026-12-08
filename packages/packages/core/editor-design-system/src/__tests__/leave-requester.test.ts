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

	it( 'should delegate to the latest requester, which a stale unregister does not remove', () => {
		// Arrange.
		const after = jest.fn();
		const newer = jest.fn();
		const unregisterOlder = registerLeaveRequester( jest.fn() );
		const unregisterNewer = registerLeaveRequester( newer );

		// Act.
		unregisterOlder();
		requestLeave( after );

		// Assert.
		expect( newer ).toHaveBeenCalledWith( after );
		expect( after ).not.toHaveBeenCalled();

		unregisterNewer();
	} );
} );
