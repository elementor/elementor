import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { __ } from '@wordpress/i18n';

import { getScannerAttribution } from '../analytics/scanner-attribution';
import { trackCheckSiteClicked } from '../analytics/track-agent-ready-event';
import { activateAgentsReady, applyCheckFix, runSiteScan, saveAgentReadySettings, undoCheckFix } from '../api';
import { AGENT_DISCOVERY_SETTINGS_KEY } from '../constants';
import { getSaveErrorMessage } from '../hooks/get-save-error-message';
import { openAngieWithPrompt } from './open-angie';
import {
	getInitialModuleEnabled,
	getModuleUnavailableReason,
	getToggleModuleKey,
	hasAnyAgentModuleEnabled,
	hasDirtyModuleChecks,
	isAgentReadyModuleToggleDisabled,
} from './scanner-check-settings';
import {
	HTTP_TOO_MANY_REQUESTS,
	OUTSIDE_SCAN_STATUS_FAILED,
	SCANNER_DEFAULT_COOLDOWN_SECONDS,
	SCANNER_MOTION,
	SCANNER_STATE_ACTIVATING,
	SCANNER_STATE_ERROR_PROGRESS,
	SCANNER_STATE_ERROR_REPORT,
	SCANNER_STATE_FIRST_CHECK,
	SCANNER_STATE_FIRST_RUN,
	SCANNER_STATE_FIXES,
	SCANNER_STATE_PROGRESS,
	SCANNER_STATE_RESCANNING,
} from './scanner-constants';
import { getProgressStepDelaysMs, getProgressSteps } from './scanner-mock-data';
import { POPPY_DISCOVERY_CHECK_ID } from './scanner-new-standards';
import { getLaterRetryAt, toFailedScanResult } from './scanner-report-adapter';
import { getBaseScore, getVisibleChecks, hasPendingFixes } from './scanner-score';
import { usePoppyFix } from './use-poppy-fix';

const MS_PER_SECOND = 1000;

const NOT_ACTIVATED_REASON = __( 'Activate Agent Ready to turn this on.', 'elementor' );

const wait = ( delayMs ) => new Promise( ( resolve ) => setTimeout( resolve, delayMs ) );

const getFallbackRetryAt = () => new Date( Date.now() + ( SCANNER_DEFAULT_COOLDOWN_SECONDS * MS_PER_SECOND ) ).toISOString();

const getThrottledRetryAt = ( error ) => error?.retryAt || getFallbackRetryAt();

const withoutKey = ( object, key ) => {
	const { [ key ]: _removed, ...rest } = object;

	return rest;
};

const getReportView = ( isActivated ) => ( isActivated ? SCANNER_STATE_FIXES : SCANNER_STATE_FIRST_CHECK );

const isThrottled = ( error ) => HTTP_TOO_MANY_REQUESTS === error?.status;

const isRetryAhead = ( retryAt ) => {
	const retryTimestamp = retryAt ? Date.parse( retryAt ) : Number.NaN;

	return ! Number.isNaN( retryTimestamp ) && retryTimestamp > Date.now();
};

const withFailedOutsideScan = ( scan, reason ) => ( {
	...( scan ?? toFailedScanResult() ),
	outsideScan: { status: OUTSIDE_SCAN_STATUS_FAILED, reason },
} );

const withModuleFlag = ( moduleEnabled, moduleKey, isEnabled ) => ( {
	...moduleEnabled,
	[ moduleKey ]: isEnabled,
} );

const withDirtyModuleKey = ( dirtyModuleKeys, moduleKey, isEnabled, initialModuleEnabled ) => (
	Boolean( initialModuleEnabled[ moduleKey ] ) === isEnabled
		? withoutKey( dirtyModuleKeys, moduleKey )
		: { ...dirtyModuleKeys, [ moduleKey ]: true }
);

export const useScannerFlow = ( {
	initialScan = null,
	initialRetryAt = null,
	isActivated: initialIsActivated = false,
	llmsConfig,
	markdownConfig,
	botAccessConfig,
	agentDiscoveryConfig,
	browserToolsConfig,
} = {} ) => {
	const moduleConfigs = useMemo( () => ( {
		llmsConfig,
		markdownConfig,
		botAccessConfig,
		agentDiscoveryConfig,
		browserToolsConfig,
	} ), [ llmsConfig, markdownConfig, botAccessConfig, agentDiscoveryConfig, browserToolsConfig ] );
	const progressSteps = useMemo( getProgressSteps, [] );
	const isModuleToggleDisabled = useCallback(
		( moduleKey ) => isAgentReadyModuleToggleDisabled( moduleKey, moduleConfigs ),
		[ moduleConfigs ],
	);
	const isMountedRef = useRef( true );
	const isScanningRef = useRef( false );
	const isActivatedRef = useRef( initialIsActivated );
	const initialModuleEnabledRef = useRef( getInitialModuleEnabled( {
		llmsConfig,
		markdownConfig,
		botAccessConfig,
		agentDiscoveryConfig,
		browserToolsConfig,
	} ) );
	const moduleEnabledRef = useRef( initialModuleEnabledRef.current );

	const [ view, setView ] = useState( initialScan ? getReportView( initialIsActivated ) : SCANNER_STATE_FIRST_RUN );
	const [ completedStepsCount, setCompletedStepsCount ] = useState( 0 );
	const [ scan, setScan ] = useState( initialScan );
	const [ cooldownRetryAt, setCooldownRetryAt ] = useState( initialRetryAt );
	const [ isActivated, setIsActivated ] = useState( initialIsActivated );
	const [ ringDurationMs, setRingDurationMs ] = useState( SCANNER_MOTION.ringArriveMs );
	const [ resolvedIds, setResolvedIds ] = useState( {} );
	const [ moduleEnabled, setModuleEnabled ] = useState( initialModuleEnabledRef.current );
	const [ dirtyModuleKeys, setDirtyModuleKeys ] = useState( {} );
	const [ savingModuleKeys, setSavingModuleKeys ] = useState( {} );
	const [ openIds, setOpenIds ] = useState( {} );
	const [ preferences, setPreferences ] = useState( {} );
	const [ areChecksExpanded, setAreChecksExpanded ] = useState( false );
	const [ actionError, setActionError ] = useState( '' );
	const [ howToFixId, setHowToFixId ] = useState( null );
	const [ savingCheckIds, setSavingCheckIds ] = useState( {} );
	const [ isTurningAgentAccessOn, setIsTurningAgentAccessOn ] = useState( false );
	const [ attribution ] = useState( getScannerAttribution );

	const isAgentAccessOn = hasAnyAgentModuleEnabled( moduleEnabled );

	useEffect( () => {
		isMountedRef.current = true;

		return () => {
			isMountedRef.current = false;
		};
	}, [] );

	const playProgressStepsUntilScanGate = useCallback( async () => {
		const gateAt = progressSteps.length - 1;
		const progressStepDelaysMs = getProgressStepDelaysMs();

		for ( let step = 1; step <= gateAt; step++ ) {
			await wait( progressStepDelaysMs[ step - 1 ] );

			if ( ! isMountedRef.current ) {
				return;
			}

			setCompletedStepsCount( step );
		}
	}, [ progressSteps.length ] );

	const showScanFailure = useCallback( async () => {
		setView( SCANNER_STATE_ERROR_PROGRESS );
		await wait( SCANNER_MOTION.errorProgressPauseMs );

		if ( isMountedRef.current ) {
			setView( SCANNER_STATE_ERROR_REPORT );
		}
	}, [] );

	const retryAt = getLaterRetryAt( scan?.retryAt, cooldownRetryAt );

	// `ignoreCooldown` is only for the first activation, which clears the server cooldown too.
	const performScan = useCallback( async ( { ignoreCooldown = false } = {} ) => {
		if ( ! ignoreCooldown && isRetryAhead( retryAt ) ) {
			return;
		}

		if ( ignoreCooldown ) {
			setCooldownRetryAt( null );
		}

		const currentScan = ignoreCooldown && scan ? { ...scan, retryAt: null } : scan;

		setActionError( '' );
		const isRescan = Boolean( currentScan );

		if ( isRescan ) {
			setView( SCANNER_STATE_RESCANNING );
		} else {
			setCompletedStepsCount( 0 );
			setView( SCANNER_STATE_PROGRESS );
		}

		let scanError = null;

		const scanPromise = runSiteScan().catch( ( error ) => {
			scanError = error;

			return null;
		} );

		const [ result ] = await Promise.all( [
			scanPromise,
			isRescan ? wait( SCANNER_MOTION.rescanMinMs ) : playProgressStepsUntilScanGate(),
		] );

		if ( ! isMountedRef.current ) {
			return;
		}

		if ( isThrottled( scanError ) ) {
			const throttledRetryAt = getThrottledRetryAt( scanError );

			setCooldownRetryAt( throttledRetryAt );

			if ( currentScan ) {
				const hasFailedOutsideScan = OUTSIDE_SCAN_STATUS_FAILED === currentScan.outsideScan?.status;

				setScan( { ...currentScan, retryAt: throttledRetryAt } );
				setView( hasFailedOutsideScan ? SCANNER_STATE_ERROR_REPORT : getReportView( isActivatedRef.current ) );
				return;
			}

			setView( SCANNER_STATE_FIRST_RUN );
			return;
		}

		if ( ! result || OUTSIDE_SCAN_STATUS_FAILED === result.outsideScan?.status ) {
			setScan( result ?? withFailedOutsideScan( currentScan, scanError?.reason ?? null ) );

			if ( isRescan ) {
				setView( SCANNER_STATE_ERROR_REPORT );
				return;
			}

			await showScanFailure();
			return;
		}

		setCompletedStepsCount( progressSteps.length );
		setScan( result );
		setResolvedIds( {} );
		initialModuleEnabledRef.current = moduleEnabledRef.current;
		setDirtyModuleKeys( {} );
		setOpenIds( {} );
		setRingDurationMs( SCANNER_MOTION.ringArriveMs );
		setView( getReportView( isActivatedRef.current ) );
	}, [ playProgressStepsUntilScanGate, progressSteps.length, retryAt, showScanFailure, scan ] );

	const runScan = useCallback( async ( options ) => {
		if ( isScanningRef.current ) {
			return;
		}

		isScanningRef.current = true;

		try {
			await performScan( options );
		} finally {
			isScanningRef.current = false;
		}
	}, [ performScan ] );

	// Only button clicks go through here, so only they are tracked. `runScan` also runs without a click (after activation).
	// The Check row Rescan isn't disabled during the cooldown, so the event is sent only when a scan really starts.
	const startScan = useCallback( ( { targetName, targetLocation } ) => {
		if ( isRetryAhead( retryAt ) ) {
			return;
		}

		trackCheckSiteClicked( {
			targetName,
			targetLocation,
			isRescan: Boolean( scan ),
			source: attribution.source,
			flowVariant: attribution.flowVariant,
		} );

		runScan();
	}, [ attribution, retryAt, runScan, scan ] );

	const setModuleFlag = useCallback( ( moduleKey, isEnabled ) => {
		const nextModuleEnabled = withModuleFlag( moduleEnabledRef.current, moduleKey, isEnabled );

		moduleEnabledRef.current = nextModuleEnabled;
		setModuleEnabled( nextModuleEnabled );
		setDirtyModuleKeys( ( current ) => withDirtyModuleKey( current, moduleKey, isEnabled, initialModuleEnabledRef.current ) );
	}, [] );

	const setDiscoveryEnabled = useCallback(
		( isEnabled ) => setModuleFlag( AGENT_DISCOVERY_SETTINGS_KEY, isEnabled ),
		[ setModuleFlag ],
	);

	const { markPoppyTurnedOnWithDiscovery, ...poppyFix } = usePoppyFix( {
		initialEnabled: Boolean( agentDiscoveryConfig?.poppy?.enabled ),
		isActivated,
		isDiscoveryEnabled: Boolean( moduleEnabled[ AGENT_DISCOVERY_SETTINGS_KEY ] ),
		setDiscoveryEnabled,
		hasPoppyRow: ( scan?.newStandards ?? [] ).some( ( check ) => POPPY_DISCOVERY_CHECK_ID === check.id ),
		scanRanAt: scan?.ranAt,
		canRescan: ! isRetryAhead( retryAt ),
		rescan: runScan,
	} );

	const activate = useCallback( async () => {
		const previousView = view;

		setActionError( '' );
		setRingDurationMs( SCANNER_MOTION.ringActivatingMs );
		setView( SCANNER_STATE_ACTIVATING );

		// The first-scan banner hands over to the rescan skeleton, so it skips the activation animation.
		const activationMinMs = SCANNER_STATE_FIRST_CHECK === previousView ? 0 : SCANNER_MOTION.ringActivatingMs;

		try {
			await Promise.all( [ activateAgentsReady(), wait( activationMinMs ) ] );
		} catch ( error ) {
			if ( isMountedRef.current ) {
				setActionError( getSaveErrorMessage( error ) );
				setView( previousView );
			}
			return;
		}

		if ( ! isMountedRef.current ) {
			return;
		}

		const nextModuleEnabled = getInitialModuleEnabled( moduleConfigs );
		Object.keys( nextModuleEnabled ).forEach( ( moduleKey ) => {
			if ( ! isModuleToggleDisabled( moduleKey ) ) {
				nextModuleEnabled[ moduleKey ] = true;
			}
		} );
		moduleEnabledRef.current = nextModuleEnabled;
		setModuleEnabled( nextModuleEnabled );
		markPoppyTurnedOnWithDiscovery();
		isActivatedRef.current = true;
		setIsActivated( true );
		setOpenIds( {} );

		// Only the first-scan banner auto-rescans, so the user sees the score change right after the click.
		if ( SCANNER_STATE_FIRST_CHECK === previousView ) {
			runScan( { ignoreCooldown: true } );
			return;
		}

		setRingDurationMs( SCANNER_MOTION.ringLandMs );
		setView( SCANNER_STATE_FIXES );
	}, [ isModuleToggleDisabled, markPoppyTurnedOnWithDiscovery, moduleConfigs, runScan, view ] );

	const enableAllToggleableModules = useCallback( () => {
		const nextModuleEnabled = { ...moduleEnabledRef.current };

		Object.keys( nextModuleEnabled ).forEach( ( moduleKey ) => {
			if ( ! isModuleToggleDisabled( moduleKey ) ) {
				nextModuleEnabled[ moduleKey ] = true;
			}
		} );

		return nextModuleEnabled;
	}, [ isModuleToggleDisabled ] );

	const buildEnableAllModulesPatch = useCallback( () => {
		const patch = {};

		Object.keys( moduleEnabledRef.current ).forEach( ( moduleKey ) => {
			if ( ! isModuleToggleDisabled( moduleKey ) ) {
				patch[ moduleKey ] = { enabled: true };
			}
		} );

		return patch;
	}, [ isModuleToggleDisabled ] );

	const turnAgentAccessBackOn = useCallback( async () => {
		if ( ! isActivated ) {
			await activate();
			return;
		}

		setActionError( '' );
		setIsTurningAgentAccessOn( true );

		const patch = buildEnableAllModulesPatch();
		const isTurningDiscoveryOn = ! moduleEnabledRef.current[ AGENT_DISCOVERY_SETTINGS_KEY ];

		try {
			await saveAgentReadySettings( patch );
		} catch ( error ) {
			if ( isMountedRef.current ) {
				setActionError( getSaveErrorMessage( error ) );
			}
			return;
		} finally {
			if ( isMountedRef.current ) {
				setIsTurningAgentAccessOn( false );
			}
		}

		if ( ! isMountedRef.current ) {
			return;
		}

		const nextModuleEnabled = enableAllToggleableModules();

		moduleEnabledRef.current = nextModuleEnabled;
		setModuleEnabled( nextModuleEnabled );
		setOpenIds( {} );

		if ( isTurningDiscoveryOn ) {
			markPoppyTurnedOnWithDiscovery();
		}
	}, [ activate, buildEnableAllModulesPatch, enableAllToggleableModules, isActivated, markPoppyTurnedOnWithDiscovery ] );

	const toggleRow = useCallback( ( checkId ) => {
		setOpenIds( ( current ) => ( current[ checkId ] ? withoutKey( current, checkId ) : { ...current, [ checkId ]: true } ) );
	}, [] );

	const openRow = useCallback( ( checkId ) => {
		setOpenIds( ( current ) => ( { ...current, [ checkId ]: true } ) );
	}, [] );

	const markResolved = useCallback( ( check, payload ) => {
		setActionError( '' );
		setResolvedIds( ( current ) => ( { ...current, [ check.id ]: payload } ) );
		setSavingCheckIds( ( current ) => ( { ...current, [ check.id ]: true } ) );

		applyCheckFix( check.id, payload )
			.catch( ( error ) => {
				if ( isMountedRef.current ) {
					setResolvedIds( ( current ) => withoutKey( current, check.id ) );
					setActionError( getSaveErrorMessage( error ) );
				}
			} )
			.finally( () => {
				if ( isMountedRef.current ) {
					setSavingCheckIds( ( current ) => withoutKey( current, check.id ) );
				}
			} );
	}, [] );

	const fixWithAngie = useCallback( ( check ) => {
		const openWithPrompt = () => openAngieWithPrompt( check.fixPrompt ).catch( ( error ) => {
			// eslint-disable-next-line no-console
			console.error( 'Opening AI failed:', error );
		} );

		const showSetupSidebar = window.elementorAdminAngieSetup?.maybeShowSetupSidebar;

		if ( showSetupSidebar?.( openWithPrompt ) ) {
			return;
		}

		openWithPrompt();
	}, [] );

	const openHowToFix = useCallback( ( check ) => {
		setHowToFixId( check.id );
	}, [] );

	const closeHowToFix = useCallback( () => {
		setHowToFixId( null );
	}, [] );

	const showHowToFix = useCallback( ( checkId ) => {
		setHowToFixId( checkId );
	}, [] );

	const setCheckEnabled = useCallback( ( check, isEnabled ) => {
		const moduleKey = getToggleModuleKey( check.id );

		if ( ! moduleKey ) {
			return;
		}

		const previousEnabled = Boolean( moduleEnabledRef.current[ moduleKey ] );

		if ( previousEnabled === isEnabled ) {
			return;
		}

		setActionError( '' );
		setModuleFlag( moduleKey, isEnabled );
		setSavingModuleKeys( ( current ) => ( { ...current, [ moduleKey ]: true } ) );

		const savePromise = isEnabled
			? applyCheckFix( check.id, { enabled: true } )
			: undoCheckFix( check.id );

		savePromise
			.then( () => {
				if ( isMountedRef.current && isEnabled && AGENT_DISCOVERY_SETTINGS_KEY === moduleKey ) {
					markPoppyTurnedOnWithDiscovery();
				}
			} )
			.catch( ( error ) => {
				if ( isMountedRef.current ) {
					setModuleFlag( moduleKey, previousEnabled );
					setActionError( getSaveErrorMessage( error ) );
				}
			} )
			.finally( () => {
				if ( isMountedRef.current ) {
					setSavingModuleKeys( ( current ) => withoutKey( current, moduleKey ) );
				}
			} );
	}, [ markPoppyTurnedOnWithDiscovery, setModuleFlag ] );

	const undoFix = useCallback( ( check ) => {
		const moduleKey = getToggleModuleKey( check.id );

		if ( moduleKey ) {
			setCheckEnabled( check, false );
			return;
		}

		const previousPayload = resolvedIds[ check.id ];

		setActionError( '' );
		setResolvedIds( ( current ) => withoutKey( current, check.id ) );
		setSavingCheckIds( ( current ) => ( { ...current, [ check.id ]: true } ) );

		undoCheckFix( check.id )
			.catch( ( error ) => {
				if ( isMountedRef.current ) {
					setResolvedIds( ( current ) => ( { ...current, [ check.id ]: previousPayload } ) );
					setActionError( getSaveErrorMessage( error ) );
				}
			} )
			.finally( () => {
				if ( isMountedRef.current ) {
					setSavingCheckIds( ( current ) => withoutKey( current, check.id ) );
				}
			} );
	}, [ resolvedIds, setCheckEnabled ] );

	const setPreference = useCallback( ( checkId, value ) => {
		setPreferences( ( current ) => ( { ...current, [ checkId ]: value } ) );
	}, [] );

	const savePreference = useCallback( ( check ) => {
		const value = ( preferences[ check.id ] ?? '' ).trim();

		if ( ! value ) {
			return;
		}

		markResolved( check, { value } );
		setOpenIds( ( current ) => withoutKey( current, check.id ) );
	}, [ preferences, markResolved ] );

	const toggleChecksExpanded = useCallback( () => {
		setAreChecksExpanded( ( current ) => ! current );
	}, [] );

	// The server reason wins: it still applies after activation, while the activation hint does not.
	const getToggleDisabledReason = useCallback( ( moduleKey ) => {
		const unavailableReason = getModuleUnavailableReason( moduleKey, moduleConfigs );

		if ( unavailableReason ) {
			return unavailableReason.message || null;
		}

		return isActivated ? null : NOT_ACTIVATED_REASON;
	}, [ isActivated, moduleConfigs ] );

	const isCheckToggleDisabled = useCallback(
		( moduleKey ) => ! isActivated || isModuleToggleDisabled( moduleKey ),
		[ isActivated, isModuleToggleDisabled ],
	);

	const visibleChecks = getVisibleChecks( scan );

	return {
		view,
		progressSteps,
		completedStepsCount,
		scan,
		isActivated,
		isAgentAccessOn,
		isTurningAgentAccessOn,
		visibleChecks,
		ringScore: getBaseScore( scan ),
		ringDurationMs,
		needsRescanForScore: hasPendingFixes( visibleChecks, resolvedIds ) || hasDirtyModuleChecks( visibleChecks, dirtyModuleKeys ),
		resolvedIds,
		moduleEnabled,
		isModuleToggleDisabled: isCheckToggleDisabled,
		isModuleUnavailable: isModuleToggleDisabled,
		getToggleDisabledReason,
		savingModuleKeys,
		openIds,
		preferences,
		areChecksExpanded,
		actionError,
		howToFixId,
		savingCheckIds,
		retryAt,
		startScan,
		activate,
		turnAgentAccessBackOn,
		toggleRow,
		openRow,
		openHowToFix,
		closeHowToFix,
		showHowToFix,
		fixWithAngie,
		undoFix,
		setCheckEnabled,
		setPreference,
		savePreference,
		toggleChecksExpanded,
		...poppyFix,
	};
};
