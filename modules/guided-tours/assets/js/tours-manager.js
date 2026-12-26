import { expandAdminSidebar, restoreAdminSidebar } from './admin-sidebar';
import { showCompletionModal } from './completion-modal';
import {
	ELEMENT_WAIT_TIMEOUT,
	GENERATED_TOUR_VERSION,
	CANVAS_OFFSET,
	HIGHLIGHT_RECHECK_DELAYS,
	DIALOG_WAIT_TIMEOUT_MS,
	GENERATED_STAGE_PADDING,
	INTRO_POPOVER_CLASS,
	PAUSED_BODY_CLASS,
	POPOVER_CLASS,
	POPOVER_OFFSET,
	SAVED_TOURS_CHANGED_EVENT,
	STAGE_PADDING,
	START_TOUR_EVENT,
} from './constants';
import {
	captureEditorPanelState,
	clickStepTarget,
	isAlreadyActivated,
	isBlockingDialogOpen,
	isDestructiveControl,
	isDisclosureControl,
	isDisclosureOpen,
	restoreEditorPanelState,
	runStepAction,
	waitForCondition,
	rightClickStepTarget,
} from './editor-step-actions';
import { showInvitation } from './invitation';
import { formatProgressText, getPopoverSide, isValidSelector } from './popover-utils';
import { getOpenControlledRegion, getUnionTargetFor, hasStepTarget, removeUnionTargets, resolveStepTarget } from './step-target';
import { clearTourOrigin, rememberTourOrigin, restoreTourOrigin } from './tour-origin';
import {
	getNextTourStep,
	getPageSteps,
	getPreviousScreenTarget,
	getTourProgressNumbers,
	isLastTourStep,
} from './tour-steps';

const escapeHtml = ( value ) => String( value ?? '' )
	.replace( /&/g, '&amp;' )
	.replace( /</g, '&lt;' )
	.replace( />/g, '&gt;' )
	.replace( /"/g, '&quot;' );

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
		this.savedTours = Array.isArray( config?.savedTours ) ? [ ...config.savedTours ] : [];
		this.lastGeneratedSpec = null;
		this.offeredTour = null;
		this.offerInvitation = null;
		this.highlightWatch = [];
		this.dialogWatch = null;
		this.dialogFrame = null;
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
			this.startSavedTour( tourId );
			return;
		}

		this.closeForRestart();
		clearTourOrigin();
		this.requestRestart( tourId );
		this.startTour( tourId, 0 );
	}

	/**
	 * Run a tour assembled at run time (e.g. by the AI assistant) instead of one from the assets index.
	 * It is never stored: no progress requests, no panel restore, no completion modal.
	 *
	 * @param {Object}          tour
	 * @param {string}          tour.id
	 * @param {string}          [tour.intro] Plain text shown in a centered popover before the first target.
	 * @param {string}          [tour.title] Title of the intro popover.
	 * @param {GeneratedStep[]} tour.steps   Steps with a `resolveTarget` function instead of a selector.
	 * @param {Object}          [tour.spec]  Serializable form of the tour (label targets); needed to save it.
	 * @return {boolean} Whether the tour started.
	 */
	startGeneratedTour( tour ) {
		if ( ! this.isGeneratedTourValid( tour ) ) {
			return false;
		}

		this.dismissOfferedTour();
		this.lastGeneratedSpec = tour.spec ? { ...tour.spec, id: tour.id } : null;

		// Driver.js injects title and description as HTML; generated text is plain text and stays that way.
		const steps = tour.steps
			.filter( ( step ) => 'function' === typeof step.resolveTarget )
			.map( ( step ) => ( { ...step, title: escapeHtml( step.title ), description: escapeHtml( step.description ) } ) );

		if ( tour.intro ) {
			steps.unshift( {
				id: `${ tour.id }-intro`,
				centered: true,
				title: escapeHtml( tour.title ?? '' ),
				description: escapeHtml( tour.intro ),
			} );
		}

		if ( ! steps.length ) {
			return false;
		}

		this.closeForRestart();
		clearTourOrigin();
		this.registerTour( { id: tour.id, version: GENERATED_TOUR_VERSION, transient: true, steps } );

		const started = this.startTour( tour.id, 0 );

		if ( started ) {
			this.startDialogWatch();
		}

		return started;
	}

	/**
	 * While a generated tour runs, hide it whenever the editor opens a dialog (save prompt, name form, menu) so the
	 * user can use the dialog, and bring it back when the dialog closes.
	 */
	startDialogWatch() {
		this.stopDialogWatch();

		if ( 'undefined' === typeof MutationObserver ) {
			return;
		}

		const sync = () => {
			this.dialogFrame = null;

			if ( ! this.driver ) {
				return;
			}

			document.body.classList.toggle( PAUSED_BODY_CLASS, isBlockingDialogOpen() );
		};

		this.dialogWatch = new MutationObserver( () => {
			if ( null === this.dialogFrame ) {
				this.dialogFrame = window.requestAnimationFrame( sync );
			}
		} );
		this.dialogWatch.observe( document.body, { childList: true, subtree: true, attributes: true, attributeFilter: [ 'style', 'class', 'aria-hidden' ] } );
	}

	stopDialogWatch() {
		this.dialogWatch?.disconnect();
		this.dialogWatch = null;

		if ( null !== this.dialogFrame ) {
			window.cancelAnimationFrame( this.dialogFrame );
			this.dialogFrame = null;
		}

		document.body.classList.remove( PAUSED_BODY_CLASS );
	}

	isTransientTour( tour = this.activeTour ) {
		return Boolean( tour?.transient );
	}

	isGeneratedTourValid( tour ) {
		return Boolean( this.driverFactory && this.isEditor() && tour?.id && Array.isArray( tour.steps ) );
	}

	/**
	 * Hold a generated tour behind a "Start tour" invitation at the top of the canvas (the same popover the editor
	 * tour uses), so the user starts it when they have finished reading the AI's answer. Replaces any earlier offer.
	 *
	 * @param {Object} tour Same shape as `startGeneratedTour`.
	 * @return {boolean} Whether the invitation is showing.
	 */
	offerGeneratedTour( tour ) {
		if ( ! this.isGeneratedTourValid( tour ) ) {
			return false;
		}

		this.dismissOfferedTour();
		this.closeForRestart();
		this.offeredTour = tour;
		this.lastGeneratedSpec = tour.spec ? { ...tour.spec, id: tour.id } : null;

		const i18n = this.config.i18n ?? {};

		this.offerInvitation = showInvitation( {
			driverFactory: this.driverFactory,
			invitation: {
				title: escapeHtml( tour.title || i18n.startTour || 'Start tour' ),
				description: escapeHtml( tour.intro || i18n.tourReady || 'Your tour is ready. Start it when you are ready.' ),
				start_label: i18n.startTour ?? 'Start tour',
				dismiss_label: i18n.dismiss ?? 'Dismiss',
			},
			onPopoverRender: ( popover ) => this.pinPopoverToCanvas( popover ),
			onStart: () => {
				const offered = this.offeredTour;

				this.offerInvitation = null;
				this.offeredTour = null;
				// The invitation already showed the intro, so the tour opens on its first target.
				this.startGeneratedTour( { ...offered, intro: undefined } );
			},
			onDismiss: () => {
				this.offerInvitation = null;
				this.offeredTour = null;
			},
		} );

		if ( ! this.offerInvitation ) {
			this.offeredTour = null;
		}

		return Boolean( this.offerInvitation );
	}

	dismissOfferedTour() {
		const invitation = this.offerInvitation;

		this.offerInvitation = null;
		this.offeredTour = null;
		invitation?.closeWithoutDismiss();
	}

	getOfferedTour() {
		return this.offeredTour;
	}

	/**
	 * Pin an element to the top-left corner of the preview canvas: under the top bar, right of the panel.
	 *
	 * @param {HTMLElement|null} element
	 */
	positionOnCanvas( element ) {
		if ( ! element ) {
			return;
		}

		const canvas = document.getElementById( 'elementor-preview' )?.getBoundingClientRect();
		const left = ( canvas?.left ?? 0 ) + CANVAS_OFFSET;
		const top = ( canvas?.top ?? 0 ) + CANVAS_OFFSET;
		const right = window.innerWidth - ( canvas?.right ?? window.innerWidth ) + CANVAS_OFFSET;

		element.style.setProperty( '--e-tour-canvas-left', `${ left }px` );
		element.style.setProperty( '--e-tour-canvas-top', `${ top }px` );
		element.style.setProperty( '--e-tour-canvas-right', `${ right }px` );
	}

	/**
	 * Tours the current user kept, newest first: `{ id, title, intro, steps }` with label targets.
	 *
	 * @return {Object[]}
	 */
	getSavedTours() {
		return this.savedTours.map( ( tour ) => ( { ...tour } ) );
	}

	/**
	 * The serializable form of the tour that was generated last, or null.
	 *
	 * @return {Object|null}
	 */
	getLastGeneratedTour() {
		return this.lastGeneratedSpec ? { ...this.lastGeneratedSpec } : null;
	}

	isSavedTour( tourId ) {
		return this.savedTours.some( ( tour ) => tour.id === tourId );
	}

	/**
	 * Persist the last generated tour for this user. Resolves with the stored tour, or null.
	 *
	 * @param {string} [title] Overrides the generated title.
	 * @return {Promise<Object|null>}
	 */
	saveGeneratedTour( title = '' ) {
		const spec = this.lastGeneratedSpec;

		if ( ! spec || ! this.config?.ajax?.saveAction ) {
			return Promise.resolve( null );
		}

		const body = new URLSearchParams( {
			action: this.config.ajax.saveAction,
			nonce: this.config.ajax.nonce,
			tour: JSON.stringify( { ...spec, title: title || spec.title } ),
		} );

		return this.requestJson( body ).then( ( response ) => {
			const saved = response?.success ? response.data?.tour : null;

			if ( ! saved?.id ) {
				return null;
			}

			this.savedTours = [ saved, ...this.savedTours.filter( ( tour ) => tour.id !== saved.id ) ];
			this.emitSavedToursChanged();

			return saved;
		} );
	}

	/**
	 * @param {string} tourId
	 * @return {Promise<boolean>}
	 */
	deleteSavedTour( tourId ) {
		if ( ! this.isSavedTour( tourId ) || ! this.config?.ajax?.deleteAction ) {
			return Promise.resolve( false );
		}

		const body = new URLSearchParams( {
			action: this.config.ajax.deleteAction,
			nonce: this.config.ajax.nonce,
			tourId,
		} );

		return this.requestJson( body ).then( ( response ) => {
			if ( ! response?.success ) {
				return false;
			}

			this.savedTours = this.savedTours.filter( ( tour ) => tour.id !== tourId );
			this.emitSavedToursChanged();

			return true;
		} );
	}

	/**
	 * Replay a saved tour: its label targets are resolved by the editor package at run time.
	 *
	 * @param {string} tourId
	 * @return {boolean}
	 */
	startSavedTour( tourId ) {
		const saved = this.savedTours.find( ( tour ) => tour.id === tourId );
		const resolveTarget = window.elementorV2?.editorGuidedTours?.resolveTarget;

		if ( ! saved || 'function' !== typeof resolveTarget ) {
			return false;
		}

		return this.startGeneratedTour( {
			id: saved.id,
			title: saved.title,
			intro: saved.intro,
			spec: saved,
			steps: ( saved.steps ?? [] ).map( ( step, index ) => ( {
				id: `${ saved.id }-step-${ index }`,
				target: step.target,
				title: step.title,
				description: step.text,
				side: step.side,
				clickBeforeNext: Boolean( step.clickBeforeNext ),
				rightClickBeforeNext: Boolean( step.rightClickBeforeNext ),
				resolveTarget: () => {
					try {
						const resolved = resolveTarget( step.target );

						return resolved?.highlight ?? resolved?.element ?? null;
					} catch ( error ) {
						return null;
					}
				},
				resolveClickTarget: () => {
					try {
						return resolveTarget( step.target )?.element ?? null;
					} catch ( error ) {
						return null;
					}
				},
			} ) ),
		} );
	}

	emitSavedToursChanged() {
		window.dispatchEvent( new CustomEvent( SAVED_TOURS_CHANGED_EVENT, { detail: { tours: this.getSavedTours() } } ) );
	}

	requestJson( body ) {
		return this.request( this.config.ajax.url, {
			body,
			credentials: 'same-origin',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
			},
			method: 'POST',
		} ).then( ( response ) => response?.json?.() ?? null ).catch( () => null );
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

		this.postAjax( body );
	}

	/**
	 * @param {string}     tourId
	 * @param {number}     stepIndex
	 * @param {TourStep[]} stepsOnScreen
	 */
	startTour( tourId, stepIndex = 0, stepsOnScreen = null ) {
		const registeredTour = this.tours.get( tourId );

		if ( ! registeredTour ) {
			return false;
		}

		const tourSteps = stepsOnScreen ?? registeredTour.tour.steps;
		this.activeTour = registeredTour.tour;
		const steps = tourSteps
			.filter( ( step ) => this.hasDrivableTarget( step ) && this.canDriveStep( step ) )
			.map( ( step ) => this.toDriverStep( step ) );

		if ( ! steps.length ) {
			return false;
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
			stagePadding: this.isTransientTour() ? GENERATED_STAGE_PADDING : STAGE_PADDING,
			smoothScroll: true,
			steps,
			waitForElement: ELEMENT_WAIT_TIMEOUT,
			onDestroyed: ( element, step, options ) => {
				this.clearHighlightWatch();
				this.stopDialogWatch();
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
			return true;
		}

		this.driver.drive( startStepIndex );

		return true;
	}

	/**
	 * @param {TourStep|GeneratedStep} step
	 * @return {boolean}
	 */
	hasDrivableTarget( step ) {
		return Boolean( step.centered ) || 'function' === typeof step.resolveTarget || isValidSelector( step.selector );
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

		// Generated steps are resolved when reached: a target can appear only after an earlier step's click.
		if ( this.isTransientTour() ) {
			return true;
		}

		return Boolean( step.action ) || hasStepTarget( step.selector );
	}

	driveEditorTour( startStepIndex ) {
		const driver = this.driver;
		const startStep = this.getTourStepById( this.driverSteps[ startStepIndex ]?.data?.id );

		this.panelSnapshot = this.isTransientTour() ? null : captureEditorPanelState();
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

		if ( this.isTransientTour() ) {
			this.moveGeneratedTour( stepId, direction );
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
	 * Generated tours have no whitelisted actions: a step flagged `clickBeforeNext` clicks its own target when the
	 * user advances, and the move waits for the next step's target to show up (bounded by the action timeout).
	 *
	 * @param {string} stepId
	 * @param {1|-1}   direction
	 */
	moveGeneratedTour( stepId, direction ) {
		const driver = this.driver;
		const currentStep = this.getTourStepById( stepId );
		const nextStep = this.getNeighborStep( stepId, direction );
		const isNextVisible = 'function' === typeof nextStep?.resolveTarget
			? () => Boolean( nextStep.resolveTarget() )
			: null;
		// A click that opens a dialog (save prompt) is settled too: the tour then pauses for the dialog at once.
		const isSettled = isNextVisible ? () => isNextVisible() || isBlockingDialogOpen() : null;
		const wantsRightClick = direction > 0 && Boolean( currentStep?.rightClickBeforeNext );
		const wantsClick = direction > 0 && Boolean( currentStep?.clickBeforeNext ) && ! wantsRightClick &&
			! currentStep?.openedOnArrival;
		const clickTarget = wantsClick || wantsRightClick ? this.resolveClickTarget( currentStep ) : null;
		// A section or tab that is already open stays open: clicking it again would close it.
		const shouldClick = wantsClick && Boolean( clickTarget ) &&
			! ( isAlreadyActivated( clickTarget ) && ( ! isNextVisible || isNextVisible() ) );
		let action = Promise.resolve();

		if ( wantsRightClick && clickTarget ) {
			action = rightClickStepTarget( clickTarget, isSettled );
		} else if ( shouldClick ) {
			action = clickStepTarget( clickTarget, isSettled );
		}

		const pendingAction = action
			.catch( () => {} )
			.then( () => this.pauseWhileDialogBlocks( driver, isNextVisible ) )
			.then( () => this.revealHiddenTarget( nextStep ) )
			.then( () => {
				if ( this.pendingAction === pendingAction ) {
					this.pendingAction = null;
				}

				if ( this.driver !== driver || false === driver?.isActive?.() ) {
					return;
				}

				this.moveToNearestGeneratedStep( driver, stepId, direction );
			} );

		this.pendingAction = pendingAction;
	}

	/**
	 * A step whose target is off screen (a field inside a collapsed Style section, an item of a closed menu) gets
	 * it revealed before the step is shown: the package clicks what revealed it during the AI's walk, or the
	 * section that hides it, instead of the step being reported missing.
	 *
	 * @param {GeneratedStep|null} step
	 * @return {Promise<boolean>} Whether a section was opened.
	 */
	revealHiddenTarget( step ) {
		const revealTarget = window.elementorV2?.editorGuidedTours?.revealTarget;

		if ( ! step?.target || step.centered || 'function' !== typeof revealTarget ) {
			return Promise.resolve( false );
		}

		if ( this.toDriverElement( step )() ) {
			return Promise.resolve( false );
		}

		return Promise.resolve()
			.then( () => revealTarget( step.target, step.opener ) )
			.then( ( shown ) => Boolean( shown ), () => false );
	}

	/**
	 * The control a `clickBeforeNext` step clicks: the matched element, not the (wider) highlighted box.
	 *
	 * @param {GeneratedStep} step
	 * @return {Element|null}
	 */
	resolveClickTarget( step ) {
		const resolve = step?.resolveClickTarget ?? step?.resolveTarget;

		if ( 'function' !== typeof resolve ) {
			return null;
		}

		try {
			return resolve() ?? null;
		} catch ( error ) {
			return null;
		}
	}

	/**
	 * A click can open a modal dialog of the editor ("You have unsaved changes") instead of the next target. The
	 * tour then steps aside (overlay and popover hidden) until the user closes the dialog, then carries on.
	 *
	 * @param {Object}        driver
	 * @param {Function|null} isNextVisible
	 * @return {Promise<void>}
	 */
	pauseWhileDialogBlocks( driver, isNextVisible ) {
		if ( ! isBlockingDialogOpen() || ( isNextVisible && isNextVisible() ) ) {
			return Promise.resolve();
		}

		document.body.classList.add( PAUSED_BODY_CLASS );

		return waitForCondition(
			() => this.driver !== driver || ! isBlockingDialogOpen() || ( isNextVisible && isNextVisible() ),
			DIALOG_WAIT_TIMEOUT_MS,
		).then( () => {
			document.body.classList.remove( PAUSED_BODY_CLASS );
		} );
	}

	/**
	 * Move to the next generated step. A step whose target is not on screen is not skipped silently: it is shown
	 * at the canvas corner with a note saying what could not be found, so the user understands the jump.
	 *
	 * @param {Object} driver
	 * @param {string} stepId
	 * @param {1|-1}   direction
	 */
	moveToNearestGeneratedStep( driver, stepId, direction ) {
		const steps = this.driverSteps ?? [];
		const index = steps.findIndex( ( step ) => step.data.id === stepId );

		for ( let i = index + direction; i >= 0 && i < steps.length; i += direction ) {
			const tourStep = this.getTourStepById( steps[ i ].data.id );
			const isAvailable = Boolean( tourStep?.centered ) || Boolean( this.toDriverElement( tourStep )() );

			if ( ! isAvailable && ! this.showMissingStep( steps[ i ], tourStep ) ) {
				continue;
			}

			if ( i === index + direction || 'function' !== typeof driver.moveTo ) {
				if ( direction > 0 ) {
					driver.moveNext();
				} else {
					driver.movePrevious();
				}
			} else {
				driver.moveTo( i );
			}

			return;
		}

		if ( direction > 0 ) {
			driver.destroy();
		}
	}

	/**
	 * Turn a generated step whose target is missing into a centered one that says so. Driver centers a step that
	 * has no element; the step object is shared with Driver, so it is changed in place.
	 *
	 * @param {Object}        driverStep
	 * @param {GeneratedStep} tourStep
	 * @return {boolean} Whether the step can now be shown.
	 */
	showMissingStep( driverStep, tourStep ) {
		if ( ! tourStep || ! this.isTransientTour() || ! driverStep?.popover ) {
			return false;
		}

		const label = String( tourStep.target ?? tourStep.title ?? '' ).replace( /^[a-z-]+:(.+?)(?:#\d+)?$/, '$1' );
		const note = ( this.config.i18n?.missingTarget ?? 'Could not find "%s" on this screen.' ).replace( '%s', escapeHtml( label ) );

		tourStep.centered = true;
		tourStep.clickBeforeNext = false;
		tourStep.rightClickBeforeNext = false;
		delete driverStep.element;
		driverStep.popover.description = `${ driverStep.popover.description }<br><em>${ note }</em>`;

		return true;
	}

	/**
	 * @param {string} stepId
	 * @param {1|-1}   direction
	 * @return {TourStep|GeneratedStep|null}
	 */
	getNeighborStep( stepId, direction ) {
		const steps = this.driverSteps ?? [];
		const index = steps.findIndex( ( step ) => step.data.id === stepId );

		if ( -1 === index ) {
			return null;
		}

		return this.getTourStepById( steps[ index + direction ]?.data?.id );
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
			// Driver centers the popover when a step has no element at all.
			...( ! step.centered && { element: this.toDriverElement( step ) } ),
			popover: {
				...( canNavigateBack && { disableButtons: [] } ),
				description: step.description,
				side: getPopoverSide( step.side ),
				title: step.title,
			},
		};
	}

	toDriverElement( step ) {
		if ( 'function' === typeof step.resolveTarget ) {
			return () => {
				try {
					this.noteDisclosure( step );

					return this.expandGeneratedHighlight( step );
				} catch ( error ) {
					return null;
				}
			};
		}

		return () => resolveStepTarget( step.selector );
	}

	/**
	 * Decide, before driver.js touches the element's attributes, whether this step's click target is a closed tab or
	 * section that should open as soon as the step appears.
	 *
	 * @param {GeneratedStep} step
	 */
	noteDisclosure( step ) {
		const control = this.resolveClickTarget( step );
		const controlsId = control?.getAttribute?.( 'aria-controls' );

		// Remembered because driver.js replaces it with its own popover id while the element is highlighted.
		if ( controlsId && 'driver-popover-content' !== controlsId ) {
			step.controlsId = controlsId;
		}

		if ( ! step.clickBeforeNext || step.openedOnArrival ) {
			step.opensOnArrival = false;
			return;
		}

		step.opensOnArrival = isDisclosureControl( control ) && ! isDisclosureOpen( control ) && ! isDestructiveControl( control );
	}

	/**
	 * Open the tab or section a step points at as soon as the step is shown, then re-highlight so the opened body
	 * is lit together with its header. Next then no longer clicks it.
	 *
	 * @param {Object} driverStep
	 */
	openDisclosureOnArrival( driverStep ) {
		const driver = this.driver;
		const step = this.getTourStepById( driverStep?.data?.id );

		if ( ! step?.opensOnArrival || step.openedOnArrival ) {
			return;
		}

		const control = this.resolveClickTarget( step );

		if ( ! control ) {
			return;
		}

		step.openedOnArrival = true;
		step.opensOnArrival = false;

		clickStepTarget( control, () => Boolean( getOpenControlledRegion( control, step.controlsId ?? null ) ) || isAlreadyActivated( control ) )
			.catch( () => false )
			.then( () => this.pauseWhileDialogBlocks( driver, null ) )
			.then( () => {
				if ( this.driver !== driver || false === driver?.isActive?.() || driver.getActiveStep?.() !== driverStep ) {
					return;
				}

				driver.moveTo( driver.getActiveIndex() );
			} );
	}

	/**
	 * The box a generated step highlights: its control's row, plus the region that control has open (a section's
	 * body, a tab's panel), so an open section is lit as a whole rather than only its header.
	 *
	 * @param {GeneratedStep} step
	 * @return {Element|null}
	 */
	expandGeneratedHighlight( step ) {
		const highlight = step.resolveTarget() ?? null;

		if ( ! highlight ) {
			return null;
		}

		const control = this.resolveClickTarget( step ) ?? highlight;
		const region = getOpenControlledRegion( control, step.controlsId ?? null ) ?? getOpenControlledRegion( highlight );

		if ( ! region || highlight.contains( region ) ) {
			return highlight;
		}

		return getUnionTargetFor( step.id, [ highlight, region ] ) ?? highlight;
	}

	/**
	 * The editor re-renders panels after a click, which can replace the node a step points at while driver.js keeps
	 * the old one (its popover then drifts to the top-left corner). Re-resolve a generated step a few times after it
	 * is shown: re-highlight when its node was swapped out, redraw when it changed size.
	 *
	 * @param {Object} driverStep
	 */
	watchGeneratedHighlight( driverStep ) {
		const driver = this.driver;

		this.clearHighlightWatch();

		if ( ! this.isTransientTour() || 'function' !== typeof driverStep?.element ) {
			return;
		}

		const rectOf = ( element ) => {
			const rect = element?.getBoundingClientRect?.();

			return rect ? [ rect.left, rect.top, rect.width, rect.height ].map( Math.round ).join( ',' ) : '';
		};

		this.highlightWatch = HIGHLIGHT_RECHECK_DELAYS.map( ( delay ) => setTimeout( () => {
			if ( this.driver !== driver || false === driver.isActive?.() || driver.getActiveStep?.() !== driverStep ) {
				return;
			}

			const active = driver.getActiveElement?.();
			const before = rectOf( active );
			let fresh = null;

			try {
				fresh = driverStep.element();
			} catch ( error ) {
				fresh = null;
			}

			if ( fresh && fresh !== active ) {
				// Swapped out by a re-render, or resolved to a different box now that the layout has settled.
				driver.moveTo( driver.getActiveIndex() );
			} else if ( fresh && rectOf( fresh ) !== before ) {
				// Same node, new size (a section finished expanding, a panel re-laid out): redraw the stage around it.
				driver.refresh?.();
			}
		}, delay ) );
	}

	clearHighlightWatch() {
		( this.highlightWatch ?? [] ).forEach( ( timer ) => clearTimeout( timer ) );
		this.highlightWatch = [];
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

		return this.postAjax( body );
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

		this.syncIntroPopover( popover, stepId );
	}

	/**
	 * A step without a target (the intro) sits at the top-left of the canvas instead of the middle of the screen.
	 *
	 * @param {Object} popover
	 * @param {string} stepId
	 */
	syncIntroPopover( popover, stepId ) {
		const wrapper = popover.wrapper;

		if ( ! wrapper ) {
			return;
		}

		if ( ! this.getTourStepById( stepId )?.centered ) {
			wrapper.classList.remove( INTRO_POPOVER_CLASS );
			return;
		}

		this.pinPopoverToCanvas( popover );
	}

	/**
	 * Move a popover without a target (the intro, the invitation) to the top-left of the canvas.
	 *
	 * @param {Object} popover
	 */
	pinPopoverToCanvas( popover ) {
		const wrapper = popover?.wrapper;

		if ( ! wrapper ) {
			return;
		}

		wrapper.classList.add( INTRO_POPOVER_CLASS );
		this.positionOnCanvas( wrapper );
	}

	resolveAdminUrl( path ) {
		return new URL( path, this.config.adminUrl ).href;
	}

	handleHighlighted( step ) {
		this.saveProgress( 'in_progress', step.data.id );
		this.emit( 'step', { stepId: step.data.id, tourId: this.activeTour.id } );
		this.openDisclosureOnArrival( step );
		this.watchGeneratedHighlight( step );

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
		if ( this.isTransientTour() ) {
			callback?.();
			return;
		}

		const body = this.createProgressBody( status, stepId );

		this.postAjax( body, callback );
	}

	/**
	 * Queue a POST to admin-ajax behind earlier progress requests; failures are swallowed.
	 *
	 * @param {URLSearchParams} body
	 * @param {Function|null}   onSuccess
	 * @return {Promise<void>} The queued request.
	 */
	postAjax( body, onSuccess = null ) {
		this.progressRequest = this.progressRequest.then( () => this.request( this.config.ajax.url, {
			body,
			credentials: 'same-origin',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded',
			},
			keepalive: true,
			method: 'POST',
		} ) ).then( () => onSuccess?.() ).catch( () => {} );

		return this.progressRequest;
	}

	emit( eventName, payload ) {
		this.listeners.get( eventName )?.forEach( ( listener ) => listener( payload ) );
	}
}
