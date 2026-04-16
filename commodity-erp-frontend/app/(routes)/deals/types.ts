export interface DealReceiverSchedule {
  id: number;
  receiver_id: number;
  receiver_name: string;
  expected_qty: string;
  lifted_quantity: string;
  remaining_qty: number;
  execution_status: string;
  invoice_party_id: number | null;
  invoice_party_name: string | null;
  payment_responsibility: string;
  remarks: string | null;
  invoice_no?: string | null;
  vehicle_no?: string | null;
  payment_status?: string | null;
}

export interface DealRecord {
  id: number;
  contract_id: string;
  deal_date: string;
  unit: string;
  commodity_id: number;
  commodity_name: string;
  total_qty: string;
  seller_rate: string;
  lifted_quantity: string;
  remaining_qty: number;
  seller_id: number;
  seller_name: string;
  principal_buyer_id: number;
  buyer_name: string;
  commission_payer: string;
  commission_basis: string;
  seller_side_rate: string;
  buyer_side_rate: string;
  commission_remarks: string | null;
  status: string;
  execution_status: string;
  receiver_schedules: DealReceiverSchedule[];
}
