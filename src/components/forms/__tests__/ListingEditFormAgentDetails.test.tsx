// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import ListingEditForm from '../ListingEditForm';
import { DISPLAY_ADDRESS_MAX_LENGTH, SUMMARY_MAX_LENGTH } from '../listingAgentDetails';
import type { AgentListingDetails, PropertyTypeFieldProps } from '../listingAgentDetails';
import type { PropertyListing, ProvenanceMap } from '@/types/listing.types';

const baseListing: PropertyListing = {
  url: 'https://x', listingId: '', source: 'llm',
  address: '45 Laburnum Road', postcode: 'SG19 1AB', price: 250000, propertyType: 'Detached house',
  bedrooms: 3, tenure: 'freehold', priceQualifier: '', bathrooms: 1, description: '', keyFeatures: [],
  images: [], floorplanUrl: null, epcRating: null, agentName: '', agentBranch: '',
  agentLogoUrl: null, councilTaxBand: null, propertyPhrase: '',
  provenance: {} as ProvenanceMap,
};

const NO_DETAILS: AgentListingDetails = { propertyTypeCode: null, summary: null, displayAddress: null };

function PickDetached({ id, value, onChange }: PropertyTypeFieldProps): JSX.Element {
  return (
    <select id={id} aria-label="Portal property type" value={value ?? ''} onChange={(e) => onChange(Number(e.target.value))}>
      <option value="">Choose</option>
      <option value="4">Detached</option>
    </select>
  );
}

describe('ListingEditForm — seller flow', () => {
  it('should keep the free-text property type and hide the portal fields when no agent details are passed', () => {
    const onSave = vi.fn();
    render(<ListingEditForm listing={baseListing} onSave={onSave} onCancel={vi.fn()} />);

    expect(screen.getByLabelText('Property type')).toHaveValue('Detached house');
    expect(screen.queryByLabelText('Summary')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Display address')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Save'));
    expect(onSave.mock.calls[0][3]).toBeUndefined();
  });
});

describe('ListingEditForm — estate agent portal fields', () => {
  it('should cap summary and display address at the Rightmove schema limits', () => {
    render(<ListingEditForm listing={baseListing} agentDetails={NO_DETAILS} onSave={vi.fn()} onCancel={vi.fn()} />);

    expect(screen.getByLabelText('Summary')).toHaveAttribute('maxLength', String(SUMMARY_MAX_LENGTH));
    expect(screen.getByLabelText('Display address')).toHaveAttribute('maxLength', String(DISPLAY_ADDRESS_MAX_LENGTH));
    expect(SUMMARY_MAX_LENGTH).toBe(1000);
    expect(DISPLAY_ADDRESS_MAX_LENGTH).toBe(120);
  });

  it('should save the typed summary and display address', () => {
    const onSave = vi.fn();
    render(<ListingEditForm listing={baseListing} agentDetails={NO_DETAILS} onSave={onSave} onCancel={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'A bright three bed home.' } });
    fireEvent.change(screen.getByLabelText('Display address'), { target: { value: 'Laburnum Road, Sandy' } });
    fireEvent.click(screen.getByText('Save'));

    expect(onSave.mock.calls[0][3]).toEqual({
      propertyTypeCode: null,
      summary: 'A bright three bed home.',
      displayAddress: 'Laburnum Road, Sandy',
    });
  });

  it('should save a cleared field as null', () => {
    const onSave = vi.fn();
    const saved: AgentListingDetails = { propertyTypeCode: 4, summary: 'Old summary', displayAddress: 'Old Road' };
    render(<ListingEditForm listing={baseListing} agentDetails={saved} onSave={onSave} onCancel={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: '   ' } });
    fireEvent.change(screen.getByLabelText('Display address'), { target: { value: '' } });
    fireEvent.click(screen.getByText('Save'));

    expect(onSave.mock.calls[0][3]).toEqual({ propertyTypeCode: 4, summary: null, displayAddress: null });
  });
});

describe('ListingEditForm — property type slot', () => {
  it('should render the injected picker in place of the free-text property type', () => {
    render(
      <ListingEditForm
        listing={baseListing}
        agentDetails={NO_DETAILS}
        renderPropertyTypeField={(props) => <PickDetached {...props} />}
        onSave={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Portal property type')).toBeInTheDocument();
    expect(screen.queryByDisplayValue('Detached house')).not.toBeInTheDocument();
  });

  it('should save the code the picker chooses and leave the free-text property type untouched', () => {
    const onSave = vi.fn();
    render(
      <ListingEditForm
        listing={baseListing}
        agentDetails={NO_DETAILS}
        renderPropertyTypeField={(props) => <PickDetached {...props} />}
        onSave={onSave}
        onCancel={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('Portal property type'), { target: { value: '4' } });
    fireEvent.click(screen.getByText('Save'));

    const [updated, provenance, , details] = onSave.mock.calls[0];
    expect(details).toEqual({ propertyTypeCode: 4, summary: null, displayAddress: null });
    expect(updated.propertyType).toBe('Detached house');
    expect(provenance.propertyType).toBeUndefined();
  });

  it('should hand the picker the saved code', () => {
    render(
      <ListingEditForm
        listing={baseListing}
        agentDetails={{ ...NO_DETAILS, propertyTypeCode: 4 }}
        renderPropertyTypeField={(props) => <PickDetached {...props} />}
        onSave={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Portal property type')).toHaveValue('4');
  });
});
