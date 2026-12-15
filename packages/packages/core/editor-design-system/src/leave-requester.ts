type LeaveRequester = ( after: () => void ) => void;

let currentRequester: LeaveRequester | null = null;

export function registerLeaveRequester( requester: LeaveRequester ) {
	currentRequester = requester;

	return () => {
		if ( currentRequester === requester ) {
			currentRequester = null;
		}
	};
}

export function requestLeave( after: () => void ) {
	if ( ! currentRequester ) {
		after();

		return;
	}

	currentRequester( after );
}
