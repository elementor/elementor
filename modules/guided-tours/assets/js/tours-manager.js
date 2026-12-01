import { expandAdminSidebar, restoreAdminSidebar } from './admin-sidebar';
import { showCompletionModal } from './completion-modal';
import { ELEMENT_WAIT_TIMEOUT, POPOVER_CLASS, POPOVER_OFFSET, STAGE_PADDING, START_TOUR_EVENT } from './constants';
import { captureEditorPanelState, restoreEditorPanelState, runStepAction } from './editor-step-actions';
import { showInvitation } from './invitation';
import { formatProgressText, getPopoverSide, isValidSelector } from './popover-utils';
import { hasStepTarget, removeUnionTargets, resolveStepTarget } from './step-target';
import { clearTourOrigin, rememberTourOrigin, restoreTourOrigin } from './tour-origin';
import {
	getNextTourStep,
	getPageSteps,
	getPreviousScreenTarget,
	getTourProgressNumbers,
	isLastTourStep,
} from './tour-steps';

export class GuidedTours {
	constructor( config, driverFactory = window.driver?.js?.driver, request = null ) {
		this.config = config;
		this.driverFactory = driverFactory;
		this.request = request ?? window.fetch.bind( window );
		this.listeners = new Map();
		this.progressRequest = Promise.resolve();
		this.tours = new Map();
		this.isNavigating = false;
		this.isRestarting = false;
		this.pendingAction = null;
	}

	init() {
		if ( ! this.driverFactory ) {
			return;
		}

		this.registerMenuTours();

		if ( ! this.config?.tour?.id ) {
			return;
		}

		this.registerTour( this.config.tour, this.config.progress );
		this.activeTour = this.config.tour;

		if ( this.config.shouldInvite ) {
			this.invite();
			return;
		}

		if ( this.shouldSuppressTour( this.config.tour.id ) ) {
			return;
		}

		const stepsOnScreen = getPageSteps( this.config.tour.steps, this.config.resumeStepId );
		const startIndex = stepsOnScreen.findIndex( ( step ) => step.id === this.config.resumeStepId );

		if ( -1 === startIndex || ! this.isStepTargetAvailable( stepsOnScreen[ startIndex ] ) ) {
			return;
		}

		this.startTour( this.config.tour.id, startIndex, stepsOnScreen );
	}

	registerMenuTours() {
		( this.config?.menuTours ?? [] ).forEach( ( { tour } ) => {
			if ( tour?.id ) {
				this.registerTour( tour );
			}
		} );

		if ( this.isEditor() ) {
			window.addEventListener( START_TOUR_EVENT, ( event ) => this.restartTour( event?.detail?.tourId ) );
		}
	}

	isEditor() {
		return 'editor' === this.config?.context;
	}

	invite() {
		const firstStep = this.config.tour.steps[ 0 ];

		this.invitation = showInvitation( {
			driverFactory: this.driverFactory,
			invitation: this.config.tour.invitation,
			onDismiss: () => this.saveProgress( 'dismissed', firstStep.id ),
			onStart: () => this.startFromInvitation( firstStep ),
		} );
	}

	startFromInvitation( firstStep ) {
		if ( ! this.isEditor() ) {
			rememberTourOrigin();
		}

		if ( firstStep.screen === this.config.screenId ) {
			this.saveProgress( 'in_progress', firstStep.id );
			this.startTour( this.activeTour.id, 0, getPageSteps( this.activeTour.steps, firstStep.id ) );
			return;
		}

		if ( ! firstStep.url ) {
			return;
		}

		this.isNavigating = true;
		this.saveProgressBeforeNavigation( firstStep.id ).then( () => {
			window.location.assign( this.resolveAdminUrl( firstStep.url ) );
		} );
	}

	/**
	 * @param {Tour}   tour
	 * @param {Object} progress
	 */
	registerTour( tour, progress = {} ) {
		this.tours.set( tour.id, { progress, tour } );
	}

	/**
	 * Restart a registered tour from its first step on the current screen.
	 *
	 * @param {string} tourId
	 */
	restartTour( tourId ) {
		if ( ! this.tours.has( tourId ) ) {
			return;
		}

		this.closeForRestart();
		clearTourOrigin();
		this.requestRestart( tourId );
		this.startTour( tourId, 0 );
	}

	closeForRestart() {
		this.isRestarting = true;

		try {
			this.invitation?.closeWithoutDismiss();
			this.driver?.destroy();
		} finally {
			this.isRestarting = false;
			this.invitation = null;
			this.pendingAction = null;
		}
	}

	requestRestart( tourId ) {
		const body = new URLSearchParams( {
			action: this.config.ajax.restartAction,
			nonce: this.config.ajax.nonce,
			tourId,
		} );

		this.progressRequest = this.progressRequest.then( () => this.request( this.config.ajax.url, {
			body,
			credentials: 'same-origin',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
			},
			keepalive: true,
			method: 'POST',
		} ) ).catch( () => {} );
	}

	/**
	 * @param {string}     tourId
	 * @param {number}     stepIndex
	 * @param {TourStep[]} stepsOnScreen
	 */
	startTour( tourId, stepIndex = 0, stepsOnScreen = null ) {
		const registeredTour = this.tours.get( tourId );

		if ( ! registeredTour ) {
			return;
		}

		const tourSteps = stepsOnScreen ?? registeredTour.tour.steps;
		this.activeTour = registeredTour.tour;
		const steps = tourSteps
			.filter( ( step ) => isValidSelector( step.selector ) && this.canDriveStep( step ) )
			.map( ( step ) => this.toDriverStep( step ) );

		if ( ! steps.length ) {
			return;
		}

		const startStepIndex = Math.max( 0, steps.findIndex( ( step ) => {
			return tourSteps.findIndex( ( tourStep ) => tourStep.id === step.data.id ) >= stepIndex;
		} ) );

		expandAdminSidebar();

		this.activeScreenSteps = tourSteps;
		this.driverSteps = steps;
		this.driver = this.driverFactory( {
			allowClose: true,
			doneBtnText: this.config.i18n?.done,
			nextBtnText: this.config.i18n?.next,
			popoverClass: POPOVER_CLASS,
			popoverOffset: POPOVER_OFFSET,
			prevBtnText: this.config.i18n?.previous,
			showProgress: true,
			skipMissingElement: true,
			stagePadding: STAGE_PADDING,
			smoothScroll: true,
			steps,
			waitForElement: ELEMENT_WAIT_TIMEOUT,
			onDestroyed: ( element, step, options ) => {
				removeUnionTargets();
				this.handleDestroyed( step, options.reason );
			},
			onHighlighted: ( element, step ) => this.handleHighlighted( step ),
			onPopoverRender: ( popover, options ) => this.syncPopoverChrome( popover, this.resolveDriverStep( options ) ),
			onDoneClick: () => this.handleDoneClick( this.resolveDriverStep(), { driver: this.driver } ),
			onNextClick: ( element, step, options ) => this.handleNextClick( step ?? this.resolveDriverStep( options ), options ),
			onPrevClick: ( element, step, options ) => this.handlePrevClick( step, options ),
		} );

		this.emit( 'start', { tourId, stepIndex } );

		if ( this.isEditor() ) {
			this.driveEditorTour( startStepIndex );
			return;
		}

		this.driver.drive( startStepIndex );
	}

	isStepTargetAvailable( step ) {
		return 'admin' !== this.config.context || hasStepTarget( step.selector );
	}

	/**
	 * In the editor a step action can mount its own target, so only steps without one are dropped up front.
	 *
	 * @param {TourStep} step
	 * @return {boolean}
	 */
	canDriveStep( step ) {
		if ( ! this.isEditor() ) {
			return this.isStepTargetAvailable( step );
		}

		return Boolean( step.action ) || hasStepTarget( step.selector );
	}

	driveEditorTour( startStepIndex ) {
		const driver = this.driver;
		const startStep = this.getTourStepById( this.driverSteps[ startStepIndex ]?.data?.id );

		this.panelSnapshot = captureEditorPanelState();
		this.runEditorAction( startStep?.action, () => {
			if ( this.driver === driver ) {
				driver.drive( startStepIndex );
			}
		} );
	}

	/**
	 * @param {string}   action
	 * @param {Function} onSettled
	 */
	runEditorAction( action, onSettled ) {
		if ( ! action ) {
			onSettled();
			return;
		}

		const pendingAction = runStepAction( action ).then( () => {
			if ( this.pendingAction === pendingAction ) {
				this.pendingAction = null;
			}

			onSettled();
		} );

		this.pendingAction = pendingAction;
	}

	/**
	 * @param {string} stepId    Id of the step the popover is on.
	 * @param {1|-1}   direction
	 */
	moveEditorTour( stepId, direction ) {
		if ( this.pendingAction ) {
			return;
		}

		const driver = this.driver;
		const targetStep = this.findEditorTargetStep( stepId, direction );

		if ( ! targetStep && direction < 0 ) {
			return;
		}

		this.runEditorAction( targetStep?.action, () => {
			if ( this.driver !== driver || false === driver?.isActive?.() ) {
				return;
			}

			if ( direction > 0 ) {
				driver.moveNext();
			} else {
				driver.movePrevious();
			}
		} );
	}

	/**
	 * The step Driver lands on: the nearest one in `direction` that has an action or a visible target,
	 * since Driver skips missing targets.
	 *
	 * @param {string} stepId
	 * @param {1|-1}   direction
	 * @return {TourStep|null}
	 */
	findEditorTargetStep( stepId, direction ) {
		const steps = this.driverSteps ?? [];
		const index = steps.findIndex( ( step ) => step.data.id === stepId );

		if ( -1 === index ) {
			return null;
		}

		for ( let i = index + direction; i >= 0 && i < steps.length; i += direction ) {
			const tourStep = this.getTourStepById( steps[ i ].data.id );

			if ( tourStep && ( tourStep.action || hasStepTarget( tourStep.selector ) ) ) {
				return tourStep;
			}
		}

		return null;
	}

	restoreEditorPanel() {
		const snapshot = this.panelSnapshot;

		this.panelSnapshot = null;

		return Promise.resolve( this.pendingAction )
			.then( () => restoreEditorPanelState( snapshot ) )
			.catch( () => {} );
	}

	/**
	 * The editor counts against the steps handed to Driver; admin tours span several screens.
	 *
	 * @param {string} stepId
	 * @return {boolean}
	 */
	isLastStep( stepId ) {
		if ( ! this.isEditor() ) {
			return isLastTourStep( this.activeTour, stepId );
		}

		const steps = this.driverSteps ?? [];

		return steps.length > 0 && steps[ steps.length - 1 ].data.id === stepId;
	}

	getProgressNumbers( stepId ) {
		if ( ! this.isEditor() ) {
			return getTourProgressNumbers( this.activeTour, stepId );
		}

		const steps = this.driverSteps ?? [];
		const index = steps.findIndex( ( step ) => step.data.id === stepId );

		return {
			current: Math.max( index + 1, 1 ),
			total: steps.length,
		};
	}

	/**
	 * @param {string} tourId
	 * @return {boolean}
	 */
	shouldSuppressTour( tourId ) {
		const status = this.tours.get( tourId )?.progress?.status;

		return 'completed' === status || 'dismissed' === status;
	}

	/**
	 * @param {string}   eventName
	 * @param {Function} callback
	 * @return {Function}
	 */
	onTourEvent( eventName, callback ) {
		const listeners = this.listeners.get( eventName ) ?? new Set();
		listeners.add( callback );
		this.listeners.set( eventName, listeners );

		return () => listeners.delete( callback );
	}

	handlePrevClick( step, options ) {
		const stepId = ( step ?? this.resolveDriverStep( options ) )?.data?.id;

		if ( this.isEditor() && stepId ) {
			this.moveEditorTour( stepId, -1 );
			return;
		}

		if ( options?.driver?.hasPreviousStep?.() ) {
			options.driver.movePrevious();
			return;
		}

		const target = stepId ? getPreviousScreenTarget( this.activeTour, stepId ) : null;

		if ( ! target ) {
			return;
		}

		this.isNavigating = true;
		this.saveProgressBeforeNavigation( target.stepId ).then( () => {
			window.location.assign( this.resolveAdminUrl( target.url ) );
		} );
	}

	toDriverStep( step ) {
		const canNavigateBack = Boolean( getPreviousScreenTarget( this.activeTour, step.id ) );

		return {
			data: { id: step.id },
			element: () => resolveStepTarget( step.selector ),
			popover: {
				...( canNavigateBack && { disableButtons: [] } ),
				description: step.description,
				side: getPopoverSide( step.side ),
				title: step.title,
			},
		};
	}

	shouldNavigateOnAdvance( tourStep, stepId, tour = this.activeTour ) {
		return Boolean( tourStep?.next_url && ! isLastTourStep( tour, stepId ) );
	}

	handleNextWithNavigation( step, tour ) {
		const nextStep = getNextTourStep( tour, step.id );

		if ( ! nextStep ) {
			return;
		}

		this.isNavigating = true;
		this.saveProgressBeforeNavigation( nextStep.id ).then( () => {
			window.location.assign( this.resolveAdminUrl( step.next_url ) );
		} );
	}

	saveProgressBeforeNavigation( stepId ) {
		const body = this.createProgressBody( 'in_progress', stepId );

		this.progressRequest = this.progressRequest.then( () => this.request( this.config.ajax.url, {
			body,
			credentials: 'same-origin',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
			},
			keepalive: true,
			method: 'POST',
		} ) ).catch( () => {} );

		return this.progressRequest;
	}

	resolveDriverStep( options = null ) {
		return options?.state?.activeStep ??
			this.driver?.getActiveStep?.() ??
			this.getActiveDriverStep();
	}

	getTourStepById( stepId ) {
		return this.activeTour?.steps?.find( ( step ) => step.id === stepId ) ?? null;
	}

	getAdvanceStep( stepId, options ) {
		const tourStep = this.getTourStepById( stepId );
		const hasNextOnPage = options?.driver?.hasNextStep?.() ?? true;

		if ( tourStep?.next_url || hasNextOnPage ) {
			return tourStep;
		}

		return this.activeScreenSteps?.[ this.activeScreenSteps.length - 1 ] ?? tourStep;
	}

	handleNextClick( step, options ) {
		const driverStep = step ?? this.resolveDriverStep( options );
		const stepId = driverStep?.data?.id;

		if ( ! stepId ) {
			options?.driver?.moveNext();
			return;
		}

		if ( this.isEditor() ) {
			this.moveEditorTour( stepId, 1 );
			return;
		}

		const tourStep = this.getAdvanceStep( stepId, options );

		if ( this.shouldNavigateOnAdvance( tourStep, stepId ) ) {
			this.handleNextWithNavigation( tourStep, this.activeTour );
			return;
		}

		options?.driver?.moveNext();
	}

	handleDoneClick( step, options ) {
		const driverStep = step ?? this.resolveDriverStep( options );
		const stepId = driverStep?.data?.id;

		if ( ! stepId ) {
			return;
		}

		if ( this.isLastStep( stepId ) ) {
			this.handleTourComplete( driverStep );
			return;
		}

		if ( this.isEditor() ) {
			this.moveEditorTour( stepId, 1 );
			return;
		}

		const tourStep = this.getAdvanceStep( stepId, options );

		if ( this.shouldNavigateOnAdvance( tourStep, stepId ) ) {
			this.handleNextWithNavigation( tourStep, this.activeTour );
			return;
		}

		options?.driver?.moveNext();
	}

	handleTourComplete( step ) {
		if ( ! step?.data?.id ) {
			return;
		}

		this.saveProgress( 'completed', step.data.id, () => {
			this.driver?.destroy();
			this.showCompletion();
		} );
	}

	showCompletion() {
		restoreAdminSidebar();

		if ( this.isEditor() ) {
			this.restoreEditorPanel().then( () => this.presentCompletion() );
			return;
		}

		this.presentCompletion();
	}

	presentCompletion() {
		const completion = this.activeTour.completion;

		if ( ! completion ) {
			this.restoreOrigin();
			return;
		}

		showCompletionModal( {
			closeLabel: this.config.i18n?.close ?? 'Close',
			completion,
			onClose: () => this.restoreOrigin(),
			onCta: () => this.goToCompletionTarget( completion ),
		} );
	}

	goToCompletionTarget( completion ) {
		if ( ! completion.cta_url ) {
			this.restoreOrigin();
			return;
		}

		clearTourOrigin();
		window.location.assign( this.resolveAdminUrl( completion.cta_url ) );
	}

	/**
	 * The editor rewrites its own URL (e.g. `active-document`), so it never navigates back to a remembered origin.
	 */
	restoreOrigin() {
		if ( this.isEditor() ) {
			clearTourOrigin();
			return;
		}

		restoreTourOrigin();
	}

	syncPopoverChrome( popover, step ) {
		const stepId = step?.data?.id;

		if ( ! stepId || ! popover ) {
			return;
		}

		const { current, total } = this.getProgressNumbers( stepId );

		if ( popover.progress ) {
			popover.progress.textContent = formatProgressText( this.config.i18n?.progress ?? '%1$s of %2$s', current, total );
		}

		if ( ! this.isLastStep( stepId ) && popover.nextButton ) {
			popover.nextButton.textContent = this.config.i18n?.next ?? 'Next';
		}
	}

	resolveAdminUrl( path ) {
		return new URL( path, this.config.adminUrl ).href;
	}

	handleHighlighted( step ) {
		this.saveProgress( 'in_progress', step.data.id );
		this.emit( 'step', { stepId: step.data.id, tourId: this.activeTour.id } );

		const popover = this.driver?.getState?.( 'popover' );

		if ( popover ) {
			this.syncPopoverChrome( popover, step );
		}
	}

	handleDestroyed( step, reason ) {
		if ( ! step?.data?.id || this.isNavigating || this.isRestarting ) {
			return;
		}

		if ( 'done' === reason ) {
			if ( this.isLastStep( step.data.id ) ) {
				return;
			}

			this.saveProgress( 'in_progress', step.data.id );
			this.emit( 'in_progress', { stepId: step.data.id, tourId: this.activeTour.id } );
			return;
		}

		restoreAdminSidebar();

		if ( this.isEditor() ) {
			this.restoreEditorPanel();
		}

		this.saveProgress( 'dismissed', step.data.id, () => this.restoreOrigin() );
		this.emit( 'dismissed', { stepId: step.data.id, tourId: this.activeTour.id } );
	}

	getActiveDriverStep() {
		const index = this.driver?.getState?.( 'activeIndex' );

		if ( index === undefined ) {
			return null;
		}

		const steps = this.driver?.getConfig?.( 'steps' ) ?? [];

		return steps[ index ] ?? null;
	}

	createProgressBody( status, stepId ) {
		return new URLSearchParams( {
			action: this.config.ajax.action,
			nonce: this.config.ajax.nonce,
			status,
			stepId,
			tourId: this.activeTour.id,
			version: this.activeTour.version,
		} );
	}

	saveProgress( status, stepId, callback = null ) {
		const body = this.createProgressBody( status, stepId );

		this.progressRequest = this.progressRequest.then( () => this.request( this.config.ajax.url, {
			body,
			credentials: 'same-origin',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
			},
			keepalive: true,
			method: 'POST',
		} ) ).then( () => callback?.() ).catch( () => {} );
	}

	emit( eventName, payload ) {
		this.listeners.get( eventName )?.forEach( ( listener ) => listener( payload ) );
	}
}
