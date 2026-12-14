import { useEffect, useRef, useState } from 'react';

import { fetchScoreHistory } from '../api';
import {
	SCORE_HISTORY_RANGE_7D,
	SCORE_HISTORY_RANGE_CUSTOM,
} from './scanner-constants';

const IDLE = 'idle';
const LOADING = 'loading';
const READY = 'ready';
const ERROR = 'error';

const isAbortError = ( error ) => Boolean( error && ( 'AbortError' === error.name || 20 === error.code ) );

export const useScoreHistory = ( {
	enabled,
	range = SCORE_HISTORY_RANGE_7D,
	customFrom = null,
	customTo = null,
} ) => {
	const [ status, setStatus ] = useState( IDLE );
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	const requestIdRef = useRef( 0 );

	useEffect( () => {
		if ( ! enabled ) {
			setStatus( IDLE );
			setData( null );
			setError( null );
			return undefined;
		}

		if ( SCORE_HISTORY_RANGE_CUSTOM === range && ( ! customFrom || ! customTo ) ) {
			setStatus( IDLE );
			setData( null );
			setError( null );
			return undefined;
		}

		const requestId = requestIdRef.current + 1;
		requestIdRef.current = requestId;
		const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;

		setStatus( LOADING );
		setError( null );

		fetchScoreHistory( {
			range,
			from: SCORE_HISTORY_RANGE_CUSTOM === range ? customFrom : undefined,
			to: SCORE_HISTORY_RANGE_CUSTOM === range ? customTo : undefined,
			signal: controller?.signal,
		} )
			.then( ( payload ) => {
				if ( requestId !== requestIdRef.current ) {
					return;
				}

				setData( payload );
				setStatus( READY );
			} )
			.catch( ( reason ) => {
				if ( requestId !== requestIdRef.current || isAbortError( reason ) ) {
					return;
				}

				setError( reason );
				setStatus( ERROR );
			} );

		return () => {
			controller?.abort();
		};
	}, [ enabled, range, customFrom, customTo ] );

	return {
		status,
		data,
		error,
		isLoading: LOADING === status,
		isReady: READY === status,
		isError: ERROR === status,
	};
};
