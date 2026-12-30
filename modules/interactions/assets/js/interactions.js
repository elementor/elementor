'use strict';

import {
	config,
	getKeyframes,
	getTransformBaselineFromComputedStyle,
	preserveTransformKeyframes,
	skipInteraction,
	extractAnimationConfig,
	parseInteractionsData,
} from './interactions-utils.js';

import { initBreakpoints } from './interactions-breakpoints.js';
import * as motionEngine from './motion-engine.js';

/**
 * Puts back what the element had inline before the animation. An effect that ends at the element's resting place leaves
 * `transform: none` or `opacity: 1`, which would win over the element's own, hover and state styles.
 *
 * @param {HTMLElement}                                                element
 * @param {{ transition: string, transform: string, opacity: string }} inlineStyles
 */
function restoreInlineStyles( element, { transition, transform, opacity } ) {
	element.style.transition = transition;

	// Motion writes the final values a frame after it reports the end.
	requestAnimationFrame( () => requestAnimationFrame( () => {
		if ( 'none' === element.style.transform ) {
			element.style.transform = transform;
		}

		if ( '1' === element.style.opacity ) {
			element.style.opacity = opacity;
		}
	} ) );
}

function scrollOutAnimation( element, inlineStyles, animConfig, keyframes, resetKeyframes, options ) {
	const viewOptions = { amount: 0.85, root: null };

	motionEngine.animate( element, resetKeyframes, { duration: 0 } );

	const stop = motionEngine.inView( element, () => {
		return () => {
			motionEngine.animate( element, keyframes, options ).then( () => {
				restoreInlineStyles( element, inlineStyles );
			} );
			if ( false === animConfig.replay ) {
				Promise.resolve().then( () => stop() );
			}
		};
	}, viewOptions );
}

function scrollInAnimation( element, inlineStyles, animConfig, keyframes, options ) {
	const viewOptions = { amount: 0, root: null };
	const stop = motionEngine.inView( element, () => {
		motionEngine.animate( element, keyframes, options ).then( () => {
			restoreInlineStyles( element, inlineStyles );
		} );
		if ( false === animConfig.replay ) {
			stop();
		}
	}, viewOptions );
}

function defaultAnimation( element, inlineStyles, keyframes, options ) {
	motionEngine.animate( element, keyframes, options ).then( () => {
		restoreInlineStyles( element, inlineStyles );
	} );
}

function applyAnimation( element, animConfig ) {
	const baseline = getTransformBaselineFromComputedStyle( element );
	const keyframes = preserveTransformKeyframes(
		getKeyframes( animConfig.effect, animConfig.type, animConfig.direction ),
		baseline,
	);
	const resetKeyframes = preserveTransformKeyframes(
		getKeyframes( animConfig.effect, 'in', animConfig.direction ),
		baseline,
	);

	const options = {
		duration: animConfig.duration / 1000,
		delay: animConfig.delay / 1000,
		ease: config().defaultEasing,
	};

	// WHY - Transition can be set on elements but once it sets it destroys all animations, so we basically put it aside.
	const { transition, transform, opacity } = element.style;
	const inlineStyles = { transition, transform, opacity };

	element.style.transition = 'none';
	if ( 'scrollOut' === animConfig.trigger ) {
		scrollOutAnimation( element, inlineStyles, animConfig, keyframes, resetKeyframes, options );
	} else if ( 'scrollIn' === animConfig.trigger ) {
		scrollInAnimation( element, inlineStyles, animConfig, keyframes, options );
	} else {
		defaultAnimation( element, inlineStyles, keyframes, options );
	}
}

function processElementInteractions( element, interactions ) {
	if ( ! interactions || ! Array.isArray( interactions ) ) {
		return;
	}

	interactions.forEach( ( interaction ) => {
		const animConfig = extractAnimationConfig( interaction );

		if ( animConfig && ! skipInteraction( animConfig ) ) {
			applyAnimation( element, animConfig );
		}
	} );
}

function initInteractions() {
	motionEngine.whenReady( () => {
		if ( ! motionEngine.isAvailable( 'animate', 'inView' ) ) {
			return;
		}

		// New method: Read centralized interactions data from script tag
		const dataScript = document.querySelector( 'script#elementor-interactions-data' );
		if ( dataScript ) {
			const elementsData = parseInteractionsData( dataScript.textContent );

			if ( ! Array.isArray( elementsData ) ) {
				return;
			}

			elementsData.forEach( ( elementData ) => {
				const { elementId, interactions } = elementData;

				if ( ! elementId || ! interactions || ! Array.isArray( interactions ) ) {
					return;
				}

				document.querySelectorAll( `[data-interaction-id="${ elementId }"]` ).forEach( ( element ) => {
					processElementInteractions( element, interactions );
				} );
			} );

			return;
		}

		// Legacy fallback: parse data-interactions attributes
		const elements = document.querySelectorAll( '[data-interactions]' );

		elements.forEach( ( element ) => {
			const interactionsData = element.getAttribute( 'data-interactions' );
			const parsedData = parseInteractionsData( interactionsData );

			processElementInteractions( element, parsedData );
		} );
	} );
}

function init() {
	initBreakpoints();
	initInteractions();
}

if ( 'loading' === document.readyState ) {
	document.addEventListener( 'DOMContentLoaded', init );
} else {
	init();
}
