import { render, screen } from '@testing-library/react';

import { StageBars } from 'elementor/modules/agents/assets/js/admin/scanner/components/stage-bars';
import { FIX_WITH_MANUAL, STAGE_ACT, STAGE_COMMERCE, STAGE_IDENTIFY, STAGE_REACH } from 'elementor/modules/agents/assets/js/admin/scanner/scanner-constants';
import { toScanResult } from 'elementor/modules/agents/assets/js/admin/scanner/scanner-report-adapter';

const OVERALL_SCORE = 74.87314285714287;
const SHOWN_OVERALL_SCORE = 75;

const getScored = ( id, task, earned, possible, extra = {} ) => ( {
	id,
	label: id,
	task,
	layer: 'accessibility',
	status: earned >= possible ? 'pass' : 'partial',
	scorable: true,
	earned,
	possible,
	...extra,
} );

const getPayments = ( id, status, extra = {} ) => ( { id, label: id, task: 'Commerce', layer: 'payments', status, scorable: false, maxScore: 3, ...extra } );

const READINESS = { find: { weight: 0.3 }, read: { weight: 0.4 }, act: { weight: 0.3 } };

const getReport = ( checks, extra = {}, checkIds = checks.map( ( { id } ) => id ) ) => ( {
	score: OVERALL_SCORE,
	testType: 'commerce',
	testTypes: [ { id: 'commerce', checkIds, readiness: READINESS } ],
	checks,
	...extra,
} );

const getPricingInfo = ( extra = {} ) => ( { id: 'pricing-info', label: 'pricing-info', task: 'Commerce', layer: 'accessibility', status: 'pass', scorable: false, earned: 3, possible: 0, maxScore: 3, ...extra } );

const STORE = { isCommerce: true, commerce: { detected: true } };

const getRealScanReport = () => getReport( [
	getScored( 'find-full', 'Find', 6, 6 ),
	getScored( 'find-half', 'Find', 0.5, 1 ),
	getScored( 'read-most', 'Read', 5.754, 9 ),
	getScored( 'read-missing', 'Read', 0, 1 ),
	getScored( 'act-most', 'Act', 3, 3 ),
	getScored( 'act-rest', 'Act', 0.2, 1 ),
	getPayments( 'ucp-support', 'partial', { earned: 1.65 } ),
	getPayments( 'acp-support', 'na' ),
	getPricingInfo(),
], STORE );

const getStage = ( report, stageId ) => toScanResult( report ).stages.find( ( { id } ) => stageId === id );

describe( 'scanner stage scoring', () => {
	it( 'matches the bars of the results page for a real scan', () => {
		// Arrange
		const report = getRealScanReport();

		// Act
		const result = toScanResult( report );

		// Assert
		expect( result.score ).toBe( SHOWN_OVERALL_SCORE );
		expect( result.stages ).toEqual( [
			{ id: STAGE_REACH, earned: 7, possible: 7 },
			{ id: STAGE_IDENTIFY, earned: 6, possible: 10 },
			{ id: STAGE_ACT, earned: 3, possible: 4 },
			{ id: STAGE_COMMERCE, earned: 5, possible: 6 },
		] );
	} );

	it( 'shows the points and health label of each real scan bar', () => {
		// Arrange
		const { stages } = toScanResult( getRealScanReport() );

		// Act
		render( <StageBars stages={ stages } /> );

		// Assert
		[ '7 / 7', '6 / 10', '3 / 4', '5 / 6' ].forEach( ( count ) => expect( screen.getByText( count ) ).toBeTruthy() );
		expect( screen.getAllByText( 'Strong' ) ).toHaveLength( 2 );
		expect( screen.getAllByText( 'Getting there' ) ).toHaveLength( 2 );
	} );

	it( 'shows neither points nor label when no points are possible', () => {
		// Arrange
		const stages = [ { id: STAGE_REACH, earned: 0, possible: 0 } ];

		// Act
		render( <StageBars stages={ stages } /> );

		// Assert
		expect( screen.queryByText( '0 / 0' ) ).toBeNull();
		expect( screen.queryByText( 'Needs work' ) ).toBeNull();
	} );

	it( 'counts and lists only the checks of the active test type', () => {
		// Arrange
		const report = getReport(
			[ getScored( 'active', 'Find', 1, 1 ), getScored( 'inactive', 'Find', 0, 5 ), getPayments( 'ucp-support', 'na' ) ],
			{},
			[ 'active' ],
		);

		// Act
		const result = toScanResult( report );

		// Assert
		expect( result.stages[ 0 ] ).toEqual( { id: STAGE_REACH, earned: 1, possible: 1 } );
		expect( result.passingChecks.map( ( { id } ) => id ) ).toEqual( [ 'active' ] );
		expect( result.checks ).toEqual( [] );
		expect( result.notApplicableChecks ).toEqual( [] );
	} );

	it( 'keeps a task commerce check in the stage of its layer while commerce is hidden', () => {
		// Arrange
		const report = getReport( [ getPricingInfo( { scorable: true, earned: 1, possible: 2 } ), getPayments( 'acp-support', 'na' ) ], { isCommerce: true } );

		// Act
		const result = toScanResult( report );

		// Assert
		expect( getStage( report, STAGE_COMMERCE ) ).toBeUndefined();
		expect( getStage( report, STAGE_IDENTIFY ) ).toEqual( { id: STAGE_IDENTIFY, earned: 1, possible: 2 } );
		expect( result.passingChecks[ 0 ].stage ).toBe( STAGE_IDENTIFY );
	} );

	it( 'moves a task commerce check to commerce in both the bar and the list, without a gain', () => {
		// Arrange
		const report = getReport( [ getPricingInfo( { status: 'partial', scorable: true, earned: 1, possible: 3 } ) ], STORE );

		// Act
		const result = toScanResult( report );

		// Assert
		expect( getStage( report, STAGE_COMMERCE ) ).toEqual( { id: STAGE_COMMERCE, earned: 1, possible: 3 } );
		expect( getStage( report, STAGE_IDENTIFY ) ).toEqual( { id: STAGE_IDENTIFY, earned: 0, possible: 0 } );
		expect( result.checks[ 0 ] ).toMatchObject( { stage: STAGE_COMMERCE, points: 0 } );
	} );

	it( 'opens commerce for a non-store with a payments result', () => {
		// Arrange
		const report = getReport( [ getPayments( 'ucp-support', 'pass' ), getPricingInfo() ] );

		// Act
		const commerce = getStage( report, STAGE_COMMERCE );

		// Assert
		expect( commerce ).toEqual( { id: STAGE_COMMERCE, earned: 6, possible: 6 } );
	} );

	it( 'adds not applicable payments points for a store even when a task commerce check passed', () => {
		// Arrange
		const report = getReport( [ getPayments( 'acp-support', 'na' ), getPricingInfo() ], STORE );

		// Act
		const commerce = getStage( report, STAGE_COMMERCE );

		// Assert
		expect( commerce ).toEqual( { id: STAGE_COMMERCE, earned: 3, possible: 6 } );
	} );

	it( 'counts not applicable points as possible for a store without results', () => {
		// Arrange
		const report = getReport( [ getPayments( 'acp-support', 'na' ), getPayments( 'ucp-support', 'na' ) ], STORE );

		// Act
		const commerce = getStage( report, STAGE_COMMERCE );

		// Assert
		expect( commerce ).toEqual( { id: STAGE_COMMERCE, earned: 0, possible: 6 } );
	} );

	it( 'weights the gain of an issue and the points of a passing check by the stage readiness weight', () => {
		// Arrange
		const report = getReport( [ getScored( 'gap', 'Read', 1, 4 ), getScored( 'done', 'Read', 6, 6 ) ] );

		// Act
		const { checks, passingChecks } = toScanResult( report );

		// Assert
		expect( checks[ 0 ].points ).toBe( 12 );
		expect( passingChecks[ 0 ].points ).toBe( 24 );
	} );

	it( 'gives no gain to commerce or to checks of a report without readiness weights', () => {
		// Arrange
		const commerceReport = getReport( [ getPayments( 'ucp-support', 'fail', { scorable: true, earned: 0, possible: 3 } ) ], STORE );
		const oldReport = { score: OVERALL_SCORE, checks: [ getScored( 'gap', 'Read', 1, 4 ) ] };

		// Act
		const points = [ commerceReport, oldReport ].map( ( report ) => toScanResult( report ).checks[ 0 ].points );

		// Assert
		expect( points ).toEqual( [ 0, 0 ] );
	} );
} );

describe( 'unmeasured store commerce rows', () => {
	const getUnmeasuredReport = ( ...extraChecks ) => getReport( [ getPayments( 'ucp-support', 'na' ), getPayments( 'acp-support', 'na' ), ...extraChecks ], STORE );
	const getIds = ( rows ) => rows.map( ( { id } ) => id );

	it.each( [
		[ 'without other commerce checks', [], { earned: 0, possible: 6 } ],
		[ 'even when a task commerce check passed', [ getPricingInfo() ], { earned: 3, possible: 9 } ],
	] )( 'lists not applicable payments checks as issues %s', ( description, extraChecks, bar ) => {
		// Arrange
		const report = getUnmeasuredReport( ...extraChecks );

		// Act
		const result = toScanResult( report );

		// Assert
		expect( getStage( report, STAGE_COMMERCE ) ).toEqual( { id: STAGE_COMMERCE, ...bar } );
		expect( getIds( result.checks ) ).toEqual( [ 'ucp-support', 'acp-support' ] );
		expect( result.notApplicableChecks ).toEqual( [] );
	} );

	it( 'presents a moved row as failed with the client guidance and no gain', () => {
		// Arrange
		const WORKER_MESSAGE = 'No ACP signals detected.';
		const report = getReport( [ getPayments( 'acp-support', 'na', { message: WORKER_MESSAGE, tier: 'required' } ) ], STORE );

		// Act
		const [ row ] = toScanResult( report ).checks;

		// Assert
		expect( row ).toMatchObject( {
			title: 'Agentic Commerce Protocol (ACP) is not enabled',
			status: 'fail',
			points: 0,
			evidence: WORKER_MESSAGE,
			fixWith: FIX_WITH_MANUAL,
		} );
		expect( row.explanation.howToFix ).toContain( 'agentic_checkout' );
		expect( row.fixPrompt ).toBe( row.explanation.howToFix );
	} );

	it( 'prefers the worker recommendation for a moved row', () => {
		// Arrange
		const WORKER_GUIDANCE = 'Worker supplied guidance.';
		const report = getReport( [ getPayments( 'ucp-support', 'na', { fix: WORKER_GUIDANCE } ) ], STORE );

		// Act
		const [ row ] = toScanResult( report ).checks;

		// Assert
		expect( row ).toMatchObject( { fixPrompt: WORKER_GUIDANCE, explanation: { howToFix: WORKER_GUIDANCE } } );
	} );

	it( 'lists a not applicable payments check nowhere when another payments check has a result', () => {
		// Arrange
		const report = getReport( [ getPayments( 'ucp-support', 'partial' ), getPayments( 'acp-support', 'na' ) ], STORE );

		// Act
		const result = toScanResult( report );

		// Assert
		expect( getIds( result.checks ) ).toEqual( [ 'ucp-support' ] );
		expect( result.passingChecks ).toEqual( [] );
		expect( result.notApplicableChecks ).toEqual( [] );
	} );

	it( 'does not list not applicable payments checks of a non-store as issues', () => {
		// Arrange
		const report = getReport( [ getPayments( 'ucp-support', 'na' ), getPayments( 'acp-support', 'na' ) ] );

		// Act
		const result = toScanResult( report );

		// Assert
		expect( result.stages.map( ( { id } ) => id ) ).not.toContain( STAGE_COMMERCE );
		expect( result.checks ).toEqual( [] );
		expect( result.notApplicableChecks ).toEqual( [] );
	} );
} );

describe( 'listed issues', () => {
	it( 'lists a check with an error status as an issue', () => {
		// Arrange
		const report = getReport( [ getScored( 'broken', 'Read', 0, 1, { status: 'error' } ) ] );

		// Act
		const { checks, passingChecks } = toScanResult( report );

		// Assert
		expect( checks.map( ( { id, status } ) => [ id, status ] ) ).toEqual( [ [ 'broken', 'error' ] ] );
		expect( passingChecks ).toEqual( [] );
	} );

	it( 'keeps commerce issues in report order after the issues that gain points', () => {
		// Arrange
		const report = getReport( [
			getPayments( 'ucp-support', 'neutral' ),
			getPayments( 'mpp-support', 'error' ),
			getScored( 'read-gap', 'Read', 0, 1 ),
			getPricingInfo( { status: 'partial', earned: 1 } ),
			getPayments( 'acp-support', 'fail' ),
		], STORE );

		// Act
		const { checks } = toScanResult( report );

		// Assert
		expect( checks.map( ( { id } ) => id ) ).toEqual( [ 'read-gap', 'ucp-support', 'mpp-support', 'pricing-info', 'acp-support' ] );
	} );
} );
