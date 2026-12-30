'use client';

import { useState, useMemo, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Truck,
  Plus,
  Download,
  RefreshCw,
  Search,
  Wallet,
  Fuel,
  Banknote,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  Trash2,
  Eye,
  Calendar,
  BarChart3,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import UserProfileDropdown from '@/components/UserProfileDropdown';
import { MONTHS } from '@/lib/constants';
import { getCompanyConfig, getThemeClasses, isOrangeTheme } from '@/lib/company';
import {
  PaymentEntryType,
  VehicleMonthlySummary,
  VehicleTrackingResult,
} from '@/lib/utils/vehicleTracking';

const formatINR = (val: number) =>
  `₹${Math.round(val || 0).toLocaleString('en-IN')}`;

const ENTRY_TYPE_META: Record<
  PaymentEntryType,
  { label: string; shortLabel: string; badgeClass: string; desc: string }
> = {
  MONEY_GIVEN: {
    label: 'Money Given',
    shortLabel: 'Money',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    desc: 'Cash / UPI / Bank payout to driver',
  },
  ADVANCE: {
    label: 'Extra Advance',
    shortLabel: 'Advance',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    desc: 'General advance (not linked to LR)',
  },
  DIESEL: {
    label: 'Extra Diesel',
    shortLabel: 'Diesel',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
    desc: 'Diesel slip / fuel card / pump credit',
  },
  SETTLEMENT: {
    label: 'Cash Returned / Settlement',
    shortLabel: 'Returned',
    badgeClass: 'bg-green-100 text-green-800 border-green-200',
    desc: 'Excess cash returned by driver',
  },
};

export default function VehicleTrackingDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();

  const user = session?.user as any;
  const company = getCompanyConfig(user?.companyId || user?.companyCode);
  const orange = isOrangeTheme(user);
  const theme = getThemeClasses(orange);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<string>(String(now.getMonth() + 1)); // '1'..'12' or 'all'
  const [selectedYear, setSelectedYear] = useState<string>(String(now.getFullYear())); // '2026' or 'all'
  const [carryForward, setCarryForward] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');

  const [selectedVehicleNo, setSelectedVehicleNo] = useState<string | null>(null);
  const [showAddEntry, setShowAddEntry] = useState(false);
  const [submittingEntry, setSubmittingEntry] = useState(false);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);
  const [savingTripKey, setSavingTripKey] = useState<string | null>(null);
  const [tripDrafts, setTripDrafts] = useState<Record<string, { advance: string; diesel: string }>>({});

  // Add Entry form state
  const [entryVehicle, setEntryVehicle] = useState('');
  const [entryVehicleType, setEntryVehicleType] = useState('TRUCK');
  const [entryDriver, setEntryDriver] = useState('');
  const [entryDate, setEntryDate] = useState(now.toISOString().slice(0, 10));
  const [entryType, setEntryType] = useState<PaymentEntryType>('MONEY_GIVEN');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryMode, setEntryMode] = useState('CASH');
  const [entryLitres, setEntryLitres] = useState('');
  const [entryRate, setEntryRate] = useState('');
  const [entryPump, setEntryPump] = useState('');
  const [entryLrNo, setEntryLrNo] = useState('');
  const [entryNotes, setEntryNotes] = useState('');

  useEffect(() => {
    document.title = `Vehicle Tracking - ${company.name}`;
  }, [company.name]);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    } else if (status === 'authenticated' && company.id !== 'chintamani') {
      router.replace('/');
    }
  }, [status, company.id, router]);

  const { data, isLoading, refetch, isFetching } = useQuery<VehicleTrackingResult & { success: boolean }>({
    queryKey: ['vehicle-tracking', selectedMonth, selectedYear, carryForward],
    queryFn: async () => {
      const qs = new URLSearchParams({
        month: selectedMonth,
        year: selectedYear,
        carryForward: String(carryForward),
      });
      const res = await fetch(`/api/vehicle-tracking?${qs.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'Failed to load vehicle tracking');
      }
      return json;
    },
    enabled: status === 'authenticated' && company.id === 'chintamani',
    staleTime: 0,
  });

  const filteredVehicles = useMemo(() => {
    const list = data?.vehicles || [];
    return list.filter((v) => {
      if (typeFilter !== 'ALL' && (v.vehicleType || '').toUpperCase() !== typeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const inVehicle = v.vehicleNumber.toLowerCase().includes(q);
        const inDriver = v.drivers.some((d) => d.toLowerCase().includes(q));
        if (!inVehicle && !inDriver) return false;
      }
      return true;
    });
  }, [data?.vehicles, typeFilter, searchQuery]);

  const filteredTotals = useMemo(() => {
    return filteredVehicles.reduce(
      (acc, v) => {
        acc.tripsCount += v.tripsCount;
        acc.openingBalance += v.openingBalance;
        acc.driverPayable += v.driverPayable;
        acc.moneyGiven += v.moneyGiven;
        acc.totalAdvance += v.totalAdvance;
        acc.lrAdvance += v.lrAdvance;
        acc.extraAdvance += v.extraAdvance;
        acc.totalDiesel += v.totalDiesel;
        acc.lrDiesel += v.lrDiesel;
        acc.extraDiesel += v.extraDiesel;
        acc.cashReturned += v.cashReturned;
        acc.totalGiven += v.totalGiven;
        acc.pendingBalance += v.pendingBalance;
        if (v.pendingBalance > 0) acc.dueToDrivers += v.pendingBalance;
        if (v.pendingBalance < 0) acc.pendingWithDrivers += Math.abs(v.pendingBalance);
        return acc;
      },
      {
        tripsCount: 0,
        openingBalance: 0,
        driverPayable: 0,
        moneyGiven: 0,
        totalAdvance: 0,
        lrAdvance: 0,
        extraAdvance: 0,
        totalDiesel: 0,
        lrDiesel: 0,
        extraDiesel: 0,
        cashReturned: 0,
        totalGiven: 0,
        pendingBalance: 0,
        dueToDrivers: 0,
        pendingWithDrivers: 0,
      }
    );
  }, [filteredVehicles]);

  const selectedVehicle: VehicleMonthlySummary | null = useMemo(() => {
    if (!selectedVehicleNo || !data?.vehicles) return null;
    return data.vehicles.find((v) => v.vehicleNumber === selectedVehicleNo) || null;
  }, [selectedVehicleNo, data?.vehicles]);

  const openAddEntryModal = (vehicle?: VehicleMonthlySummary) => {
    if (vehicle) {
      setEntryVehicle(vehicle.vehicleNumber === 'UNASSIGNED' ? '' : vehicle.vehicleNumber);
      setEntryVehicleType(vehicle.vehicleType !== 'UNKNOWN' ? vehicle.vehicleType : 'TRUCK');
      setEntryDriver(vehicle.primaryDriver !== '-' ? vehicle.primaryDriver : '');
    } else {
      setEntryVehicle(data?.knownVehicles?.[0]?.vehicleNumber || '');
      setEntryVehicleType(data?.knownVehicles?.[0]?.vehicleType || 'TRUCK');
      setEntryDriver('');
    }
    // Default entry date to selected month/year if valid
    const y = selectedYear !== 'all' ? selectedYear : String(now.getFullYear());
    const m = selectedMonth !== 'all' ? selectedMonth.padStart(2, '0') : String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    setEntryDate(`${y}-${m}-${d}`);
    setEntryType('MONEY_GIVEN');
    setEntryAmount('');
    setEntryMode('CASH');
    setEntryLitres('');
    setEntryRate('');
    setEntryPump('');
    setEntryLrNo('');
    setEntryNotes('');
    setShowAddEntry(true);
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryVehicle.trim()) {
      toast.error('Please enter or select a vehicle number');
      return;
    }
    const amt = Number(entryAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error('Please enter a valid positive amount');
      return;
    }

    setSubmittingEntry(true);
    try {
      const res = await fetch('/api/vehicle-tracking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicleNumber: entryVehicle.trim().toUpperCase(),
          vehicleType: entryVehicleType,
          driverName: entryDriver.trim() || undefined,
          entryDate,
          entryType,
          amount: amt,
          paymentMode: entryMode,
          litres: entryType === 'DIESEL' && entryLitres ? Number(entryLitres) : undefined,
          ratePerLitre: entryType === 'DIESEL' && entryRate ? Number(entryRate) : undefined,
          pumpName: entryType === 'DIESEL' && entryPump ? entryPump.trim() : undefined,
          lrNo: entryLrNo.trim() || undefined,
          notes: entryNotes.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'Failed to save entry');
      }
      toast.success(`${ENTRY_TYPE_META[entryType].label} recorded for ${entryVehicle.toUpperCase()}`);
      setShowAddEntry(false);
      await refetch();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save entry');
    } finally {
      setSubmittingEntry(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    if (!confirm('Delete this ledger entry?')) return;
    setDeletingEntryId(id);
    try {
      const res = await fetch(`/api/vehicle-tracking/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error || 'Delete failed');
      toast.success('Entry deleted');
      await refetch();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete entry');
    } finally {
      setDeletingEntryId(null);
    }
  };

  const handleSaveTripAdvanceDiesel = async (lrNo: string, advanceVal: string, dieselVal: string) => {
    setSavingTripKey(lrNo);
    try {
      const adv = advanceVal === '' ? 0 : Number(advanceVal);
      const dsl = dieselVal === '' ? 0 : Number(dieselVal);
      if (!Number.isFinite(adv) || adv < 0 || !Number.isFinite(dsl) || dsl < 0) {
        toast.error('Advance and Diesel must be 0 or greater');
        return;
      }
      const res = await fetch(`/api/lrs/${encodeURIComponent(lrNo)}/advance-diesel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ advance: adv, diesel: dsl }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json?.error || 'Update failed');
      toast.success(`Updated Advance & Diesel for ${lrNo}`);
      setTripDrafts((prev) => {
        const next = { ...prev };
        delete next[lrNo];
        return next;
      });
      await refetch();
      queryClient.invalidateQueries({ queryKey: ['lrs'] });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update');
    } finally {
      setSavingTripKey(null);
    }
  };

  const handleExportExcel = () => {
    const qs = new URLSearchParams({
      month: selectedMonth,
      year: selectedYear,
      carryForward: String(carryForward),
    });
    window.open(`/api/vehicle-tracking/export?${qs.toString()}`, '_blank');
  };

  const periodLabel = `${
    selectedMonth === 'all' ? 'All Months' : MONTHS[parseInt(selectedMonth, 10) - 1]
  } ${selectedYear === 'all' ? '' : selectedYear}`.trim();

  const availableYears = data?.availableYears || [now.getFullYear(), now.getFullYear() - 1];

  const renderPendingBadge = (amount: number) => {
    if (Math.abs(amount) < 0.5) {
      return (
        <Badge className="bg-green-100 text-green-800 border border-green-300 font-semibold whitespace-nowrap">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Settled
        </Badge>
      );
    }
    if (amount > 0) {
      return (
        <div className="flex flex-col items-end">
          <span className="font-bold text-amber-700 text-sm whitespace-nowrap">{formatINR(amount)}</span>
          <span className="text-[10px] font-medium text-amber-600 whitespace-nowrap">Payable to driver</span>
        </div>
      );
    }
    return (
      <div className="flex flex-col items-end">
        <span className="font-bold text-red-600 text-sm whitespace-nowrap">{formatINR(Math.abs(amount))}</span>
        <span className="text-[10px] font-medium text-red-500 whitespace-nowrap">Pending at driver</span>
      </div>
    );
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-gray-500 text-sm">Loading Vehicle Tracking...</div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${theme.pageBg}`}>
      {/* Header */}
      <div
        className={`${theme.headerGradient} text-white py-4 md:py-6 shadow-lg`}
        style={{
          background: orange
            ? 'linear-gradient(to right, #f97316, #ea580c, #b45309)'
            : 'linear-gradient(to right, #2563eb, #1e40af)',
        }}
      >
        <div className="container mx-auto px-3 md:px-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Button
                onClick={() => router.push('/')}
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/20 px-2"
                title="Back to LR Dashboard"
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div className="bg-white/20 backdrop-blur-sm p-2 md:p-3 rounded-lg flex-shrink-0">
                <Truck className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl md:text-3xl font-bold truncate">
                  {orange ? company.name : 'Vehicle-Wise Tracking'}
                </h1>
                <p className={`${theme.headerSubtext} text-[11px] sm:text-xs md:text-sm truncate`}>
                  {orange
                    ? 'Vehicle-Wise Tracking • Monthly Money, Advance, Diesel & Pending Ledger'
                    : `${company.name} • Monthly Money, Advance, Diesel & Pending Ledger`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                onClick={handleExportExcel}
                size="sm"
                className={theme.headerSecondaryBtn}
              >
                <Download className="w-4 h-4 mr-1.5" />
                <span className="hidden sm:inline">Export Excel</span>
              </Button>
              <Button
                onClick={() => openAddEntryModal()}
                size="sm"
                className={`${theme.headerPrimaryBtn} font-semibold shadow-md`}
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Record Entry
              </Button>
              {session && (
                <div className="border-l border-white/30 pl-2">
                  <UserProfileDropdown
                    email={session.user?.email ?? undefined}
                    name={session.user?.name ?? undefined}
                    role={user?.role}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-3 md:px-4 py-5 md:py-7 space-y-5">
        {/* Period & Filter Card */}
        <Card className="border shadow-sm">
          <CardContent className="p-4">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Search vehicle number or driver name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-gray-500 hidden sm:block" />
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="all">All Months</option>
                    {MONTHS.map((m, idx) => (
                      <option key={m} value={String(idx + 1)}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="all">All Years</option>
                  {availableYears.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="ALL">All Types</option>
                  <option value="PICKUP">PICKUP</option>
                  <option value="TRUCK">TRUCK</option>
                  <option value="TOROUS">TOROUS</option>
                </select>

                {selectedMonth !== 'all' && selectedYear !== 'all' && (
                  <label className={`flex items-center gap-2 h-10 px-3 rounded-md border text-xs sm:text-sm cursor-pointer select-none ${carryForward ? theme.activeToggleBg : 'bg-white border-gray-200 text-gray-700'}`}>
                    <input
                      type="checkbox"
                      checked={carryForward}
                      onChange={(e) => setCarryForward(e.target.checked)}
                      className={`w-4 h-4 ${theme.checkboxAccent}`}
                    />
                    Carry Forward Balance
                  </label>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => refetch()}
                  disabled={isFetching}
                  className="h-10"
                >
                  <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
                </Button>
              </div>
            </div>

            <div className={`mt-3 px-3 py-2 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${theme.infoBox}`}>
              <span>
                <strong>Viewing:</strong> {periodLabel} • Formula:{' '}
                <code className="bg-white/70 px-1.5 py-0.5 rounded text-[11px]">
                  Pending = Opening + Trip Pay − (Money Given + Advance + Diesel − Cash Returned)
                </code>
              </span>
              <span className="font-medium">
                {filteredVehicles.length} vehicle(s) • {filteredTotals.tripsCount} trip(s)
              </span>
            </div>
          </CardContent>
        </Card>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 md:gap-4">
          <Card className="border-0 shadow-sm bg-gradient-to-br from-slate-50 to-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500 font-medium">Trip Payable (Drivers)</p>
                  <p className="text-xl md:text-2xl font-bold text-gray-900 mt-1">
                    {formatINR(filteredTotals.driverPayable)}
                  </p>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {filteredTotals.tripsCount} trips across {filteredVehicles.filter((v) => v.tripsCount > 0).length} vehicles
                  </p>
                </div>
                <div className={`p-2.5 rounded-xl text-white ${theme.iconBg}`}>
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-50 to-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-blue-700 font-medium">Money Given</p>
                  <p className="text-xl md:text-2xl font-bold text-blue-700 mt-1">
                    {formatINR(filteredTotals.moneyGiven)}
                  </p>
                  <p className="text-[11px] text-blue-600/80 mt-0.5">Cash / UPI / Bank payouts</p>
                </div>
                <div className="p-2.5 rounded-xl bg-blue-600 text-white">
                  <Banknote className="w-5 h-5" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm bg-gradient-to-br from-amber-50 to-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-amber-700 font-medium">Total Advance</p>
                  <p className="text-xl md:text-2xl font-bold text-amber-700 mt-1">
                    {formatINR(filteredTotals.totalAdvance)}
                  </p>
                  <p className="text-[11px] text-amber-600 mt-0.5">
                    LR: {formatINR(filteredTotals.lrAdvance)} • Extra: {formatINR(filteredTotals.extraAdvance)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-500 text-white">
                  <Wallet className="w-5 h-5" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm bg-gradient-to-br from-purple-50 to-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-purple-700 font-medium">Total Diesel</p>
                  <p className="text-xl md:text-2xl font-bold text-purple-700 mt-1">
                    {formatINR(filteredTotals.totalDiesel)}
                  </p>
                  <p className="text-[11px] text-purple-600 mt-0.5">
                    LR: {formatINR(filteredTotals.lrDiesel)} • Extra: {formatINR(filteredTotals.extraDiesel)}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-purple-600 text-white">
                  <Fuel className="w-5 h-5" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className={`border-0 shadow-sm ${filteredTotals.pendingBalance < 0 ? 'bg-gradient-to-br from-red-50 to-white' : 'bg-gradient-to-br from-emerald-50 to-white'}`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-xs font-medium ${filteredTotals.pendingBalance < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                    Net Pending Balance
                  </p>
                  <p className={`text-xl md:text-2xl font-bold mt-1 ${filteredTotals.pendingBalance < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                    {formatINR(Math.abs(filteredTotals.pendingBalance))}
                  </p>
                  <p className="text-[10px] text-gray-600 mt-0.5">
                    Due: {formatINR(filteredTotals.dueToDrivers)} | At driver: {formatINR(filteredTotals.pendingWithDrivers)}
                  </p>
                </div>
                <div className={`p-2.5 rounded-xl text-white ${filteredTotals.pendingBalance < 0 ? 'bg-red-500' : 'bg-emerald-600'}`}>
                  <AlertCircle className="w-5 h-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Vehicle Summary Table */}
        <Card className="shadow-sm border">
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-lg md:text-xl flex items-center gap-2">
                  <Truck className={`w-5 h-5 ${theme.iconColor}`} />
                  All Vehicles — {periodLabel}
                </CardTitle>
                <CardDescription>
                  Click any vehicle row to inspect LR trips (edit Advance/Diesel inline) and add Money Given / Diesel / Settlement entries.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border overflow-x-auto">
              <table className="w-full min-w-[960px] text-sm">
                <thead className="bg-muted/60 border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-3 text-left">Vehicle</th>
                    <th className="px-3 py-3 text-left">Driver(s)</th>
                    <th className="px-2 py-3 text-center">Trips</th>
                    {carryForward && selectedMonth !== 'all' && selectedYear !== 'all' && (
                      <th className="px-3 py-3 text-right">Opening Bal</th>
                    )}
                    <th className="px-3 py-3 text-right">Trip Pay</th>
                    <th className="px-3 py-3 text-right text-blue-700">Money Given</th>
                    <th className="px-3 py-3 text-right text-amber-700">Advance</th>
                    <th className="px-3 py-3 text-right text-purple-700">Diesel</th>
                    <th className="px-3 py-3 text-right">Total Given</th>
                    <th className="px-3 py-3 text-right">Pending</th>
                    <th className="px-3 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y bg-white">
                  {isLoading ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-10 text-center text-gray-500">
                        Loading vehicle tracking summary...
                      </td>
                    </tr>
                  ) : filteredVehicles.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-10 text-center text-gray-500">
                        No vehicles match this filter. Create an LR or click <strong>Record Entry</strong> to start tracking.
                      </td>
                    </tr>
                  ) : (
                    filteredVehicles.map((v) => (
                      <tr
                        key={v.vehicleNumber}
                        onClick={() => setSelectedVehicleNo(v.vehicleNumber)}
                        className={`${theme.rowHover} cursor-pointer transition-colors`}
                      >
                        <td className="px-3 py-3">
                          <div className="font-semibold text-gray-900">{v.vehicleNumber}</div>
                          <Badge variant="outline" className="text-[10px] mt-0.5 px-1.5 py-0">
                            {v.vehicleType}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-gray-700 text-xs max-w-[160px] truncate" title={v.drivers.join(', ')}>
                          {v.drivers.length > 0 ? v.drivers.join(', ') : <span className="text-gray-400">-</span>}
                        </td>
                        <td className="px-2 py-3 text-center">
                          <Badge className={`${theme.badgeSoft} border font-semibold`}>{v.tripsCount}</Badge>
                        </td>
                        {carryForward && selectedMonth !== 'all' && selectedYear !== 'all' && (
                          <td className="px-3 py-3 text-right text-xs">
                            <span className={v.openingBalance < 0 ? 'text-red-600 font-medium' : v.openingBalance > 0 ? 'text-amber-700 font-medium' : 'text-gray-400'}>
                              {v.openingBalance === 0 ? '-' : formatINR(v.openingBalance)}
                            </span>
                          </td>
                        )}
                        <td className="px-3 py-3 text-right font-medium text-gray-900">
                          {formatINR(v.driverPayable)}
                        </td>
                        <td className="px-3 py-3 text-right font-medium text-blue-700">
                          {v.moneyGiven > 0 ? formatINR(v.moneyGiven) : <span className="text-gray-300">-</span>}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <div className="font-medium text-amber-700">
                            {v.totalAdvance > 0 ? formatINR(v.totalAdvance) : <span className="text-gray-300">-</span>}
                          </div>
                          {v.lrAdvance > 0 && v.extraAdvance > 0 && (
                            <div className="text-[10px] text-gray-500">
                              LR {formatINR(v.lrAdvance)} + {formatINR(v.extraAdvance)}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <div className="font-medium text-purple-700">
                            {v.totalDiesel > 0 ? formatINR(v.totalDiesel) : <span className="text-gray-300">-</span>}
                          </div>
                          {(v.lrDiesel > 0 && v.extraDiesel > 0) || v.totalDieselLitres > 0 ? (
                            <div className="text-[10px] text-gray-500">
                              {v.lrDiesel > 0 && v.extraDiesel > 0 ? `LR ${formatINR(v.lrDiesel)} + ${formatINR(v.extraDiesel)}` : ''}
                              {v.totalDieselLitres > 0 ? `${v.lrDiesel > 0 && v.extraDiesel > 0 ? ' • ' : ''}${v.totalDieselLitres}L` : ''}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold text-gray-800">
                          {formatINR(v.totalGiven)}
                          {v.cashReturned > 0 && (
                            <div className="text-[10px] text-green-600 font-normal">
                              Ret: −{formatINR(v.cashReturned)}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {renderPendingBadge(v.pendingBalance)}
                        </td>
                        <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedVehicleNo(v.vehicleNumber)}
                              className="h-8 px-2 text-xs"
                              title="View vehicle monthly ledger"
                            >
                              <Eye className="w-3.5 h-3.5 mr-1" />
                              Details
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => openAddEntryModal(v)}
                              className={`h-8 px-2 text-xs ${theme.primaryBtn}`}
                              title="Add entry for this vehicle"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {filteredVehicles.length > 0 && (
                  <tfoot className="bg-slate-100 border-t-2 font-bold text-sm">
                    <tr>
                      <td className="px-3 py-3" colSpan={2}>TOTAL ({filteredVehicles.length} vehicles)</td>
                      <td className="px-2 py-3 text-center">{filteredTotals.tripsCount}</td>
                      {carryForward && selectedMonth !== 'all' && selectedYear !== 'all' && (
                        <td className="px-3 py-3 text-right">{formatINR(filteredTotals.openingBalance)}</td>
                      )}
                      <td className="px-3 py-3 text-right">{formatINR(filteredTotals.driverPayable)}</td>
                      <td className="px-3 py-3 text-right text-blue-700">{formatINR(filteredTotals.moneyGiven)}</td>
                      <td className="px-3 py-3 text-right text-amber-700">{formatINR(filteredTotals.totalAdvance)}</td>
                      <td className="px-3 py-3 text-right text-purple-700">{formatINR(filteredTotals.totalDiesel)}</td>
                      <td className="px-3 py-3 text-right">{formatINR(filteredTotals.totalGiven)}</td>
                      <td className="px-3 py-3 text-right">{renderPendingBadge(filteredTotals.pendingBalance)}</td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Yearly Trend Chart */}
        {data?.monthlyTrend && data.monthlyTrend.length > 0 && (
          <Card className="shadow-sm border">
            <CardHeader className="pb-2">
              <CardTitle className="text-base md:text-lg flex items-center gap-2">
                <BarChart3 className={`w-5 h-5 ${theme.iconColor}`} />
                Monthly Spend Overview ({selectedYear === 'all' ? now.getFullYear() : selectedYear})
              </CardTitle>
              <CardDescription>
                Money given, Advance, and Diesel totals across all vehicles month by month.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="month" fontSize={12} />
                    <YAxis fontSize={12} tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                    <Tooltip formatter={(value: any) => formatINR(Number(value))} />
                    <Legend />
                    <Bar dataKey="moneyGiven" name="Money Given" fill={orange ? '#ea580c' : '#2563eb'} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="advance" name="Advance" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="diesel" name="Diesel" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Vehicle Monthly Ledger Detail Modal */}
      <Dialog open={!!selectedVehicle} onOpenChange={(open) => { if (!open) setSelectedVehicleNo(null); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto w-[96vw]">
          {selectedVehicle && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-start justify-between gap-2 pr-6">
                  <div>
                    <DialogTitle className="text-xl flex items-center gap-2">
                      <Truck className={`w-5 h-5 ${theme.iconColor}`} />
                      {selectedVehicle.vehicleNumber}
                      <Badge variant="outline" className="text-xs">{selectedVehicle.vehicleType}</Badge>
                    </DialogTitle>
                    <DialogDescription>
                      {periodLabel} • Driver(s): {selectedVehicle.drivers.join(', ') || 'Not assigned'}
                    </DialogDescription>
                  </div>
                  <Button size="sm" onClick={() => openAddEntryModal(selectedVehicle)} className={theme.primaryBtn}>
                    <Plus className="w-4 h-4 mr-1" />
                    Add Entry
                  </Button>
                </div>
              </DialogHeader>

              {/* Mini Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-center my-2">
                <div className="p-2.5 rounded-lg bg-slate-50 border">
                  <div className="text-[10px] text-gray-500 uppercase">Opening</div>
                  <div className="font-bold text-sm mt-0.5">{formatINR(selectedVehicle.openingBalance)}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border">
                  <div className="text-[10px] text-gray-500 uppercase">Trip Pay</div>
                  <div className="font-bold text-sm mt-0.5">{formatINR(selectedVehicle.driverPayable)}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-100">
                  <div className="text-[10px] text-blue-700 uppercase">Money Given</div>
                  <div className="font-bold text-sm text-blue-700 mt-0.5">{formatINR(selectedVehicle.moneyGiven)}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-100">
                  <div className="text-[10px] text-amber-700 uppercase">Advance</div>
                  <div className="font-bold text-sm text-amber-700 mt-0.5">{formatINR(selectedVehicle.totalAdvance)}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-purple-50 border border-purple-100">
                  <div className="text-[10px] text-purple-700 uppercase">Diesel</div>
                  <div className="font-bold text-sm text-purple-700 mt-0.5">{formatINR(selectedVehicle.totalDiesel)}</div>
                </div>
                <div className={`p-2.5 rounded-lg border ${selectedVehicle.pendingBalance < 0 ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'}`}>
                  <div className={`text-[10px] uppercase ${selectedVehicle.pendingBalance < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                    {selectedVehicle.pendingBalance < 0 ? 'At Driver' : 'Pending'}
                  </div>
                  <div className={`font-bold text-sm mt-0.5 ${selectedVehicle.pendingBalance < 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                    {formatINR(Math.abs(selectedVehicle.pendingBalance))}
                  </div>
                </div>
              </div>

              {/* LR Trips Table with inline Advance & Diesel edit */}
              <div className="mt-3">
                <h4 className="font-semibold text-sm mb-2">
                  LR Trips ({selectedVehicle.trips.length})
                  <span className="text-xs font-normal text-gray-500 ml-2">
                    Edit Advance or Diesel directly and click Save
                  </span>
                </h4>
                <div className="rounded-md border overflow-x-auto">
                  <table className="w-full text-xs min-w-[650px]">
                    <thead className="bg-muted/60 border-b">
                      <tr>
                        <th className="px-2 py-2 text-left">LR No</th>
                        <th className="px-2 py-2 text-left">Date</th>
                        <th className="px-2 py-2 text-left">Driver</th>
                        <th className="px-2 py-2 text-left">Route</th>
                        <th className="px-2 py-2 text-right">Trip Pay</th>
                        <th className="px-2 py-2 text-right">Advance (₹)</th>
                        <th className="px-2 py-2 text-right">Diesel (₹)</th>
                        <th className="px-2 py-2 text-center">Save</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {selectedVehicle.trips.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-3 py-4 text-center text-gray-500">
                            No LR trips recorded for this vehicle in {periodLabel}.
                          </td>
                        </tr>
                      ) : (
                        selectedVehicle.trips.map((t) => {
                          const draft = tripDrafts[t.lrNo];
                          const advVal = draft ? draft.advance : String(t.advance || 0);
                          const dslVal = draft ? draft.diesel : String(t.diesel || 0);
                          const dirty = !!draft && (Number(draft.advance) !== t.advance || Number(draft.diesel) !== t.diesel);
                          return (
                            <tr key={t.lrNo} className="hover:bg-slate-50">
                              <td className="px-2 py-2 font-medium">{t.lrNo}</td>
                              <td className="px-2 py-2 whitespace-nowrap">{t.lrDate}</td>
                              <td className="px-2 py-2">{t.driverName || '-'}</td>
                              <td className="px-2 py-2 max-w-[160px] truncate">{t.from} → {t.to}</td>
                              <td className="px-2 py-2 text-right font-medium">{formatINR(t.tripPay)}</td>
                              <td className="px-2 py-2 text-right">
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={advVal}
                                  onChange={(e) =>
                                    setTripDrafts((prev) => ({
                                      ...prev,
                                      [t.lrNo]: { advance: e.target.value, diesel: dslVal },
                                    }))
                                  }
                                  className="w-20 px-1.5 py-1 text-right border rounded focus:outline-none focus:ring-1 focus:ring-amber-500"
                                />
                              </td>
                              <td className="px-2 py-2 text-right">
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={dslVal}
                                  onChange={(e) =>
                                    setTripDrafts((prev) => ({
                                      ...prev,
                                      [t.lrNo]: { advance: advVal, diesel: e.target.value },
                                    }))
                                  }
                                  className="w-20 px-1.5 py-1 text-right border rounded focus:outline-none focus:ring-1 focus:ring-purple-500"
                                />
                              </td>
                              <td className="px-2 py-2 text-center">
                                <Button
                                  size="sm"
                                  variant={dirty ? 'default' : 'ghost'}
                                  disabled={!dirty || savingTripKey === t.lrNo}
                                  onClick={() => handleSaveTripAdvanceDiesel(t.lrNo, advVal, dslVal)}
                                  className={`h-7 px-2 text-xs ${dirty ? theme.primaryBtn : ''}`}
                                >
                                  {savingTripKey === t.lrNo ? '...' : 'Save'}
                                </Button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Manual Ledger Entries Table */}
              <div className="mt-4">
                <h4 className="font-semibold text-sm mb-2">
                  Money / Extra Advance / Diesel / Settlement Entries ({selectedVehicle.entries.length})
                </h4>
                <div className="rounded-md border overflow-x-auto">
                  <table className="w-full text-xs min-w-[650px]">
                    <thead className="bg-muted/60 border-b">
                      <tr>
                        <th className="px-2 py-2 text-left">Date</th>
                        <th className="px-2 py-2 text-left">Type</th>
                        <th className="px-2 py-2 text-left">Driver</th>
                        <th className="px-2 py-2 text-left">Mode / Pump</th>
                        <th className="px-2 py-2 text-left">Notes</th>
                        <th className="px-2 py-2 text-right">Amount</th>
                        <th className="px-2 py-2 text-center">Del</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {selectedVehicle.entries.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-3 py-4 text-center text-gray-500">
                            No extra ledger entries for this month.
                          </td>
                        </tr>
                      ) : (
                        selectedVehicle.entries.map((e) => {
                          const meta = ENTRY_TYPE_META[e.entryType] || ENTRY_TYPE_META.MONEY_GIVEN;
                          return (
                            <tr key={e.id} className="hover:bg-slate-50">
                              <td className="px-2 py-2 whitespace-nowrap">{e.entryDate}</td>
                              <td className="px-2 py-2">
                                <Badge variant="outline" className={`text-[10px] ${meta.badgeClass}`}>
                                  {meta.label}
                                </Badge>
                              </td>
                              <td className="px-2 py-2">{e.driverName || '-'}</td>
                              <td className="px-2 py-2">
                                <span>{e.paymentMode || 'CASH'}</span>
                                {e.litres ? <span className="text-gray-500 ml-1">({e.litres}L)</span> : null}
                                {e.pumpName ? <div className="text-[10px] text-gray-500">{e.pumpName}</div> : null}
                              </td>
                              <td className="px-2 py-2 max-w-[180px] truncate">{e.notes || '-'}</td>
                              <td className="px-2 py-2 text-right font-semibold">{formatINR(e.amount)}</td>
                              <td className="px-2 py-2 text-center">
                                <button
                                  type="button"
                                  disabled={deletingEntryId === e.id}
                                  onClick={() => handleDeleteEntry(e.id)}
                                  className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50"
                                  title="Delete entry"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <DialogFooter className="mt-4">
                <Button variant="outline" onClick={() => setSelectedVehicleNo(null)}>
                  <X className="w-4 h-4 mr-1" /> Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Ledger Entry Modal */}
      <Dialog open={showAddEntry} onOpenChange={setShowAddEntry}>
        <DialogContent className="max-w-lg w-[95vw]">
          <DialogHeader>
            <DialogTitle>Record Vehicle Entry</DialogTitle>
            <DialogDescription>
              Log Money Given, Extra Advance, Extra Diesel, or Cash Returned for a vehicle.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddEntry} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="vt-vehicle">Vehicle No *</Label>
                <Input
                  id="vt-vehicle"
                  list="vt-known-vehicles"
                  value={entryVehicle}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setEntryVehicle(val);
                    const match = data?.knownVehicles?.find((kv) => kv.vehicleNumber === val);
                    if (match) setEntryVehicleType(match.vehicleType);
                  }}
                  placeholder="MH-13-CT-1101"
                  required
                />
                <datalist id="vt-known-vehicles">
                  {(data?.knownVehicles || []).map((kv) => (
                    <option key={kv.vehicleNumber} value={kv.vehicleNumber} />
                  ))}
                </datalist>
              </div>
              <div>
                <Label htmlFor="vt-type">Vehicle Type</Label>
                <select
                  id="vt-type"
                  value={entryVehicleType}
                  onChange={(e) => setEntryVehicleType(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="PICKUP">PICKUP</option>
                  <option value="TRUCK">TRUCK</option>
                  <option value="TOROUS">TOROUS</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="vt-date">Date *</Label>
                <Input
                  id="vt-date"
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="vt-driver">Driver Name</Label>
                <Input
                  id="vt-driver"
                  value={entryDriver}
                  onChange={(e) => setEntryDriver(e.target.value)}
                  placeholder="Optional"
                />
              </div>
            </div>

            <div>
              <Label>Entry Type *</Label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                {(['MONEY_GIVEN', 'ADVANCE', 'DIESEL', 'SETTLEMENT'] as PaymentEntryType[]).map((t) => {
                  const meta = ENTRY_TYPE_META[t];
                  const active = entryType === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setEntryType(t)}
                      className={`p-2 rounded-lg border text-left transition-all ${
                        active ? `${meta.badgeClass} border-2 shadow-sm` : 'bg-white border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <div className="font-semibold text-xs">{meta.label}</div>
                      <div className="text-[10px] opacity-80">{meta.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="vt-amount">Amount (₹) *</Label>
                <Input
                  id="vt-amount"
                  type="number"
                  min="0.01"
                  step="any"
                  value={entryAmount}
                  onChange={(e) => setEntryAmount(e.target.value)}
                  placeholder="e.g. 2500"
                  required
                />
              </div>
              <div>
                <Label htmlFor="vt-mode">Payment Mode</Label>
                <select
                  id="vt-mode"
                  value={entryMode}
                  onChange={(e) => setEntryMode(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK">Bank Transfer</option>
                  <option value="FUEL_CARD">Fuel Card</option>
                  <option value="CREDIT">Pump Credit</option>
                </select>
              </div>
            </div>

            {entryType === 'DIESEL' && (
              <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-purple-50 border border-purple-100">
                <div>
                  <Label htmlFor="vt-litres" className="text-xs">Litres</Label>
                  <Input
                    id="vt-litres"
                    type="number"
                    min="0"
                    step="any"
                    value={entryLitres}
                    onChange={(e) => {
                      const l = e.target.value;
                      setEntryLitres(l);
                      if (l && entryRate && !entryAmount) {
                        setEntryAmount(String(Math.round(Number(l) * Number(entryRate) * 100) / 100));
                      }
                    }}
                    placeholder="25"
                    className="h-9 bg-white"
                  />
                </div>
                <div>
                  <Label htmlFor="vt-rate" className="text-xs">Rate/L (₹)</Label>
                  <Input
                    id="vt-rate"
                    type="number"
                    min="0"
                    step="any"
                    value={entryRate}
                    onChange={(e) => {
                      const r = e.target.value;
                      setEntryRate(r);
                      if (entryLitres && r) {
                        setEntryAmount(String(Math.round(Number(entryLitres) * Number(r) * 100) / 100));
                      }
                    }}
                    placeholder="94.5"
                    className="h-9 bg-white"
                  />
                </div>
                <div>
                  <Label htmlFor="vt-pump" className="text-xs">Pump / Slip</Label>
                  <Input
                    id="vt-pump"
                    value={entryPump}
                    onChange={(e) => setEntryPump(e.target.value)}
                    placeholder="HP Pump"
                    className="h-9 bg-white"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="vt-lr">Linked LR No (optional)</Label>
                <Input
                  id="vt-lr"
                  value={entryLrNo}
                  onChange={(e) => setEntryLrNo(e.target.value)}
                  placeholder={company.lrPrefix + '...'}
                />
              </div>
              <div>
                <Label htmlFor="vt-notes">Notes / Remarks</Label>
                <Input
                  id="vt-notes"
                  value={entryNotes}
                  onChange={(e) => setEntryNotes(e.target.value)}
                  placeholder="Optional details"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setShowAddEntry(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submittingEntry} className={theme.primaryBtn}>
                {submittingEntry ? 'Saving...' : 'Save Entry'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
