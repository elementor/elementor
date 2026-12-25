<?php

namespace Elementor\Modules\GuidedTours;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Tours generated in the editor (e.g. by the AI assistant) that a user chose to keep, stored per user.
 * Steps address their targets by label, so a saved tour replays against whatever the editor shows at the time.
 */
class Saved_Tours {
	const USER_META_KEY = 'elementor_guided_tours_saved';
	const MAX_TOURS = 20;
	const MAX_STEPS = 12;
	const MAX_TITLE_LENGTH = 80;
	const MAX_TEXT_LENGTH = 500;
	const MAX_INTRO_LENGTH = 600;

	private const ALLOWED_SIDES = [ 'top', 'right', 'bottom', 'left' ];

	public function all( ?int $user_id = null ): array {
		$tours = get_user_meta( $user_id ?? get_current_user_id(), self::USER_META_KEY, true );

		return is_array( $tours ) ? array_values( array_filter( $tours, 'is_array' ) ) : [];
	}

	/**
	 * @param array $tour Raw tour from the client: title, intro, steps[]{ target, title, text, side?, clickBeforeNext?, rightClickBeforeNext? }.
	 * @return array The stored tour, or [] when it is invalid.
	 */
	public function save( array $tour, ?int $user_id = null ): array {
		$normalized = $this->normalize( $tour );

		if ( empty( $normalized ) ) {
			return [];
		}

		$user_id = $user_id ?? get_current_user_id();
		$tours = array_values( array_filter(
			$this->all( $user_id ),
			fn( array $saved ) => ( $saved['id'] ?? '' ) !== $normalized['id']
		) );
		array_unshift( $tours, $normalized );
		$tours = array_slice( $tours, 0, self::MAX_TOURS );

		if ( false === update_user_meta( $user_id, self::USER_META_KEY, $tours ) ) {
			return [];
		}

		return $normalized;
	}

	public function delete( string $tour_id, ?int $user_id = null ): bool {
		$user_id = $user_id ?? get_current_user_id();
		$tours = $this->all( $user_id );
		$remaining = array_values( array_filter( $tours, fn( array $saved ) => ( $saved['id'] ?? '' ) !== $tour_id ) );

		if ( count( $remaining ) === count( $tours ) ) {
			return false;
		}

		return false !== update_user_meta( $user_id, self::USER_META_KEY, $remaining );
	}

	private function normalize( array $tour ): array {
		$id = sanitize_key( $tour['id'] ?? '' );
		$title = $this->text( $tour['title'] ?? '', self::MAX_TITLE_LENGTH );
		$steps = [];

		foreach ( array_slice( (array) ( $tour['steps'] ?? [] ), 0, self::MAX_STEPS ) as $step ) {
			$normalized_step = $this->normalize_step( $step );

			if ( ! empty( $normalized_step ) ) {
				$steps[] = $normalized_step;
			}
		}

		if ( '' === $id || '' === $title || empty( $steps ) ) {
			return [];
		}

		return [
			'id' => $id,
			'title' => $title,
			'intro' => $this->text( $tour['intro'] ?? '', self::MAX_INTRO_LENGTH ),
			'steps' => $steps,
			'created' => time(),
		];
	}

	private function normalize_step( $step ): array {
		if ( ! is_array( $step ) ) {
			return [];
		}

		$target = $this->text( $step['target'] ?? '', self::MAX_TITLE_LENGTH );
		$title = $this->text( $step['title'] ?? '', self::MAX_TITLE_LENGTH );
		$text = $this->text( $step['text'] ?? '', self::MAX_TEXT_LENGTH );

		if ( '' === $target || '' === $title || '' === $text ) {
			return [];
		}

		$normalized = [
			'target' => $target,
			'title' => $title,
			'text' => $text,
			'clickBeforeNext' => ! empty( $step['clickBeforeNext'] ) && 'false' !== $step['clickBeforeNext'],
			'rightClickBeforeNext' => ! empty( $step['rightClickBeforeNext'] ) && 'false' !== $step['rightClickBeforeNext'],
		];

		if ( in_array( $step['side'] ?? '', self::ALLOWED_SIDES, true ) ) {
			$normalized['side'] = $step['side'];
		}

		return $normalized;
	}

	private function text( $value, int $max_length ): string {
		if ( ! is_scalar( $value ) ) {
			return '';
		}

		$text = sanitize_text_field( wp_strip_all_tags( (string) $value ) );

		return mb_substr( $text, 0, $max_length );
	}
}
